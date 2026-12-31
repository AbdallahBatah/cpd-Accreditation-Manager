'use server';

import { randomUUID } from 'node:crypto';
import { APIError } from 'better-auth/api';
import { and, eq, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { isCountry } from '@/content/countries';
import { addProviderFor } from '@/lib/providers';
import { cleanCode, referrerOf } from '@/lib/referrals';
import { db } from '@/db';
import { consents, credentials, memberships, organisations, sessions, users } from '@/db/schema';
import { current, requireClient } from '@/lib/access';
import { audit } from '@/lib/audit';
import { accountsMode } from '@/lib/accounts';
import { auth, staffReady, PASSWORD_MAX, PASSWORD_MIN } from '@/lib/auth';
import { field, INSTAGRAM, isEmail, LINKEDIN, secretField, webAddress, words, type FormState } from '@/lib/form';
import { asLang, type Lang } from '@/lib/i18n';
import { legalEdition, syncContent } from '@/lib/content';
import { mailReady, sendMail } from '@/lib/mail';
import { clearTries, tooMany, visitor } from '@/lib/throttle';
import { issueToken, useToken } from '@/lib/tokens';

const closed = (lang: Lang): FormState => ({ message: words(lang)('Accounts are not open yet.', 'الحسابات غير متاحة بعد.') });
const slowDown = (lang: Lang): FormState => ({ message: words(lang)('Too many tries. Please wait 15 minutes and try again.', 'محاولات كثيرة. يرجى الانتظار 15 دقيقة ثم المحاولة مرة أخرى.') });

function passwordProblem(lang: Lang, password: string, email = '') {
  const say = words(lang);
  if (password.length < PASSWORD_MIN) return say(`Use at least ${PASSWORD_MIN} characters. A few unrelated words work well.`, `استخدم ${PASSWORD_MIN} حرفاً على الأقل. بضع كلمات غير مترابطة خيار جيد.`);
  if (password.length > PASSWORD_MAX) return say(`Use no more than ${PASSWORD_MAX} characters.`, `استخدم ${PASSWORD_MAX} حرفاً كحد أقصى.`);
  const local = email.split('@')[0].toLowerCase();
  if (new Set(password).size < 5 || (local.length > 3 && password.toLowerCase().includes(local))) return say('Choose something harder to guess.', 'اختر كلمة مرور يصعب تخمينها.');
}

export async function register(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  if ((await accountsMode()) !== 'open') return closed(lang);
  if (field(d, 'fax')) redirect(`/${lang}/account/check-email`); // Hidden field: only form-filling bots see it.

  const company = field(d, 'kind') !== 'individual';
  const v = {
    name: field(d, 'name', 120), email: field(d, 'email', 200).toLowerCase(), password: secretField(d, 'password'), country: field(d, 'country', 2),
    legalName: field(d, 'legalName', 200), registrationNumber: field(d, 'registrationNumber', 60), noNumber: d.get('noNumber') === 'on', registrationException: field(d, 'registrationException', 500),
    jobTitle: field(d, 'jobTitle', 120), website: field(d, 'website', 300), linkedin: field(d, 'linkedin', 300), noLinkedin: d.get('noLinkedin') === 'on', linkedinException: field(d, 'linkedinException', 500), instagram: field(d, 'instagram', 300),
  };
  const errors: Record<string, string> = {};
  const reason = say('Tell us why in a few words.', 'اذكر السبب باختصار.');
  if (v.name.length < 2) errors.name = say('Enter your full name.', 'أدخل اسمك الكامل.');
  if (!isEmail(v.email)) errors.email = say('Enter an email address such as name@example.com.', 'أدخل بريداً إلكترونياً مثل name@example.com.');
  const weak = passwordProblem(lang, v.password, v.email); if (weak) errors.password = weak;
  if (!isCountry(v.country)) errors.country = say('Choose a country.', 'اختر البلد.');
  if (company) {
    if (v.legalName.length < 2) errors.legalName = say('Enter the name exactly as it is registered.', 'أدخل الاسم كما هو مسجل رسمياً.');
    if (v.noNumber ? v.registrationException.length < 5 : v.registrationNumber.length < 2) errors[v.noNumber ? 'registrationException' : 'registrationNumber'] = v.noNumber ? reason : say('Enter the number, or tick the box below.', 'أدخل الرقم أو حدد الخيار أدناه.');
    if (v.jobTitle.length < 2) errors.jobTitle = say('Enter your role in the organisation.', 'أدخل صفتك في المؤسسة.');
    if (v.website && !webAddress(v.website)) errors.website = say('Enter a web address such as example.com.', 'أدخل عنوان موقع مثل example.com.');
    if (d.get('authority') !== 'on') errors.authority = say('You need to be allowed to act for the organisation.', 'يجب أن تكون مخولاً بتمثيل المؤسسة.');
  } else {
    if (v.noLinkedin ? v.linkedinException.length < 5 : !webAddress(v.linkedin, LINKEDIN)) errors[v.noLinkedin ? 'linkedinException' : 'linkedin'] = v.noLinkedin ? reason : say('Enter your LinkedIn address, or tick the box below.', 'أدخل رابط حسابك في LinkedIn أو حدد الخيار أدناه.');
    if (v.instagram && !webAddress(v.instagram, INSTAGRAM)) errors.instagram = say('Enter an address that starts with instagram.com.', 'أدخل رابطاً يبدأ بـ instagram.com.');
  }
  const code = cleanCode(field(d, 'referral', 20)); const referrer = await referrerOf(code);
  if (code && !referrer) errors.referral = say('We do not recognise this code. Check it, or leave the box empty.', 'لم نتعرف على هذا الكود. تأكد منه أو اترك الخانة فارغة.');
  if (d.get('terms') !== 'on') errors.terms = say('Please read and accept these to continue.', 'يرجى قراءتها والموافقة عليها للمتابعة.');
  if (Object.keys(errors).length) return { errors, message: say('Some details need correcting.', 'بعض البيانات تحتاج إلى تصحيح.') };

  if (await tooMany(`register-ip:${await visitor()}`, 20, 60) || await tooMany(`register:${v.email}`, 4, 60)) return slowDown(lang);

  await syncContent();
  // The password is hashed either way, so the time taken does not reveal whether the address is already used.
  const password = await (await auth().$context).password.hash(v.password);
  const id = randomUUID();
  const token = await db().transaction(async (tx) => {
    const [added] = await tx.insert(users).values({ id, name: v.name, email: v.email, language: lang }).onConflictDoNothing({ target: users.email }).returning({ id: users.id });
    if (!added) return null;
    await tx.insert(credentials).values({ id: randomUUID(), accountId: id, providerId: 'credential', userId: id, password });
    const [org] = await tx.insert(organisations).values(company
      ? { kind: 'organisation', legalName: v.legalName, country: v.country, registrationNumber: v.noNumber ? null : v.registrationNumber, registrationException: v.noNumber ? v.registrationException : null, website: v.website ? webAddress(v.website) : null }
      : { kind: 'individual', legalName: v.name, country: v.country, linkedin: v.noLinkedin ? null : webAddress(v.linkedin, LINKEDIN), linkedinException: v.noLinkedin ? v.linkedinException : null, instagram: v.instagram ? webAddress(v.instagram, INSTAGRAM) : null },
    ).returning();
    await addProviderFor(org, tx, { referredBy: referrer?.id });
    await tx.insert(memberships).values({ organisationId: org.id, userId: id, role: 'owner', jobTitle: company ? v.jobTitle : null });
    const agreed = { userId: id, version: legalEdition(), language: lang };
    await tx.insert(consents).values([
      { ...agreed, document: 'terms', granted: true }, { ...agreed, document: 'privacy', granted: true },
      ...(company ? [{ ...agreed, document: 'authority', granted: true }] : []),
      { ...agreed, document: 'marketing', granted: d.get('marketing') === 'on' },
    ]);
    await audit({ actorId: id, action: 'account.registered', subjectId: org.id, detail: { kind: company ? 'organisation' : 'individual' } }, tx);
    return issueToken(id, 'confirm_email', tx);
  });

  const to = { email: v.email, name: v.name, language: lang };
  let sent: boolean;
  if (token) sent = await sendMail('confirm', to, `/account/confirm?token=${token}`);
  else {
    // Tell only the owner of the address. The page looks the same to everyone.
    const [owner] = await db().select({ name: users.name }).from(users).where(eq(users.email, v.email));
    sent = await sendMail('exists', { ...to, name: owner?.name ?? '' }, '/account/sign-in');
  }
  redirect(`/${lang}/account/check-email${sent ? '' : '?problem=1'}`);
}

export async function resendConfirmation(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  if (!mailReady() || (await accountsMode()) === 'closed') return closed(lang);
  const email = field(d, 'email').toLowerCase();
  if (!isEmail(email)) return { errors: { email: say('Enter an email address such as name@example.com.', 'أدخل بريداً إلكترونياً مثل name@example.com.') } };
  if (await tooMany(`mail-ip:${await visitor()}`, 30, 60) || await tooMany(`resend:${email}`, 3, 60)) return slowDown(lang);
  // Sent after the reply, so a known address does not take longer than an unknown one.
  after(async () => {
    const [u] = await db().select().from(users).where(and(eq(users.email, email), eq(users.emailVerified, false), eq(users.kind, 'client')));
    if (u && !u.disabledAt) await sendMail('confirm', u, `/account/confirm?token=${await issueToken(u.id, 'confirm_email')}`);
  });
  return { ok: true, message: say('If this address is waiting to be confirmed, a new link is on its way. Only the newest link works.', 'إذا كان هذا البريد بانتظار التأكيد، فسيصلك رابط جديد. ولا يعمل إلا أحدث رابط.') };
}

export async function confirmEmail(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn);
  if ((await accountsMode()) === 'closed') return closed(lang);
  const person = await db().transaction(async (tx) => {
    const userId = await useToken(field(d, 'token'), 'confirm_email', tx);
    if (!userId) return null;
    const [u] = await tx.update(users).set({ emailVerified: true, updatedAt: new Date() }).where(eq(users.id, userId)).returning();
    await audit({ actorId: userId, action: 'account.email_confirmed', subjectId: userId }, tx);
    return u;
  });
  if (!person) return { message: words(lang)('This link has already been used or has expired. Ask for a new one below.', 'استُخدم هذا الرابط من قبل أو انتهت صلاحيته. اطلب رابطاً جديداً أدناه.') };
  after(() => sendMail('ready', person, '/account/sign-in'));
  redirect(`/${lang}/account/sign-in?done=confirmed`);
}

export async function signIn(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  if (!staffReady()) return closed(lang);
  const email = field(d, 'email').toLowerCase(); const password = secretField(d, 'password');
  if (!isEmail(email) || !password) return { message: say('Enter your email address and password.', 'أدخل بريدك الإلكتروني وكلمة المرور.') };
  const key = `sign-in:${email}`;
  const byIp = await tooMany(`sign-in-ip:${await visitor()}`, 60, 15);
  if (await tooMany(key, 8, 15) || byIp) {
    await audit({ action: 'sign_in.blocked', detail: { email } });
    return slowDown(lang);
  }

  let kind: string; let second = false;
  try {
    const r = await auth().api.signInEmail({ body: { email, password }, headers: await headers() });
    const [u] = await db().select({ id: users.id, kind: users.kind }).from(users).where(eq(users.email, email));
    if (u.kind === 'client' && (await accountsMode()) === 'closed') { await auth().api.signOut({ headers: await headers() }).catch(() => {}); return closed(lang); }
    kind = u.kind; second = 'twoFactorRedirect' in r;
    // With two steps the count is cleared only after the second one.
    if (!second) { await clearTries(key); await audit({ actorId: u.id, action: 'sign_in.succeeded' }); }
  } catch (e) {
    if (!(e instanceof APIError)) throw e;
    const unconfirmed = e.body?.code === 'EMAIL_NOT_VERIFIED'; // Reported only after the right password.
    await audit({ action: 'sign_in.failed', detail: { email, unconfirmed } });
    return { message: unconfirmed
      ? say('Confirm your email address first. Look for our message, or ask for a new link below.', 'أكّد بريدك الإلكتروني أولاً. ابحث عن رسالتنا أو اطلب رابطاً جديداً أدناه.')
      : say('The email address or password is not right.', 'البريد الإلكتروني أو كلمة المرور غير صحيحة.') };
  }
  redirect(second ? `/${lang}/staff/two-step` : kind === 'staff' ? `/${lang}/staff` : `/${lang}/account`);
}

export async function signOut(langIn: string) {
  const lang = asLang(langIn);
  const me = await current();
  if (staffReady()) await auth().api.signOut({ headers: await headers() }).catch(() => {});
  if (me) await audit({ actorId: me.user.id, action: 'sign_out' });
  redirect(`/${lang}/${me?.user.kind === 'staff' ? 'staff' : 'account'}/sign-in?done=out`);
}

export async function askReset(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  if (!staffReady()) return closed(lang);
  const email = field(d, 'email').toLowerCase();
  if (!isEmail(email)) return { errors: { email: say('Enter an email address such as name@example.com.', 'أدخل بريداً إلكترونياً مثل name@example.com.') } };
  if (!mailReady()) return { message: say('We cannot send email yet. Ask International CPD for a link to choose a new password.', 'لا يمكننا إرسال البريد حالياً. اطلب من International CPD رابطاً لاختيار كلمة مرور جديدة.') };
  if (await tooMany(`mail-ip:${await visitor()}`, 30, 60) || await tooMany(`reset:${email}`, 3, 60)) return slowDown(lang);
  after(async () => {
    const [u] = await db().select({ user: users }).from(users).innerJoin(credentials, eq(credentials.userId, users.id)).where(eq(users.email, email));
    if (!u || u.user.disabledAt) return;
    await audit({ action: 'password.reset_requested', subjectId: u.user.id });
    await sendMail('reset', u.user, `/${u.user.kind === 'staff' ? 'staff' : 'account'}/reset?token=${await issueToken(u.user.id, 'reset_password')}`);
  });
  return { ok: true, message: say('If there is an account for this address, a link to choose a new password is on its way. It expires after one hour.', 'إذا كان لهذا البريد حساب، فسيصلك رابط لاختيار كلمة مرور جديدة. تنتهي صلاحيته بعد ساعة واحدة.') };
}

/** Shared by "choose a new password" and "set up my staff account". */
export async function setPassword(langIn: string, purpose: 'reset_password' | 'staff_invite' | 'client_invite', _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn);
  if (!staffReady()) return closed(lang);
  const invite = purpose !== 'reset_password'; const client = purpose === 'client_invite';
  if (client && (await accountsMode()) === 'closed') return closed(lang);
  if (client && d.get('terms') !== 'on') return { errors: { terms: words(lang)('Please read and accept these to continue.', 'يرجى قراءتها والموافقة عليها للمتابعة.') } };
  await syncContent();
  const password = secretField(d, 'password');
  const weak = passwordProblem(lang, password);
  if (weak) return { errors: { password: weak } };
  const hashed = await (await auth().$context).password.hash(password);
  const person = await db().transaction(async (tx) => {
    const userId = await useToken(field(d, 'token'), purpose, tx);
    if (!userId) return null;
    const [u] = await tx.select().from(users).where(eq(users.id, userId));
    if (u.disabledAt || (invite && u.kind !== (client ? 'client' : 'staff'))) return null;
    await tx.insert(credentials).values({ id: randomUUID(), accountId: userId, providerId: 'credential', userId, password: hashed })
      .onConflictDoUpdate({ target: [credentials.userId, credentials.providerId], set: { password: hashed, updatedAt: new Date() } });
    if (invite) await tx.update(users).set({ emailVerified: true, updatedAt: new Date() }).where(eq(users.id, userId));
    if (client) await tx.insert(consents).values((['terms', 'privacy'] as const).map((document) => ({ userId, document, version: legalEdition(), language: lang, granted: true })));
    await tx.delete(sessions).where(eq(sessions.userId, userId));
    await audit({ actorId: userId, action: client ? 'account.activated' : invite ? 'staff.activated' : 'password.reset', subjectId: userId }, tx);
    return u;
  });
  if (!person) return { message: words(lang)('This link has already been used or has expired. Ask for a new one.', 'استُخدم هذا الرابط من قبل أو انتهت صلاحيته. اطلب رابطاً جديداً.') };
  await clearTries(`sign-in:${person.email}`);
  if (!invite) after(() => sendMail('changed', person, `/${person.kind === 'staff' ? 'staff' : 'account'}/forgot`));
  redirect(`/${lang}/${person.kind === 'staff' ? 'staff' : 'account'}/sign-in?done=password`);
}

export async function changePassword(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await current();
  if (!me) redirect(`/${lang}/account/sign-in`);
  const next = secretField(d, 'password');
  const weak = passwordProblem(lang, next, me.user.email);
  if (weak) return { errors: { password: weak } };
  if (await tooMany(`change:${me.user.id}`, 6, 15)) return slowDown(lang);
  try {
    await auth().api.changePassword({ body: { currentPassword: secretField(d, 'currentPassword'), newPassword: next, revokeOtherSessions: true }, headers: await headers() });
  } catch (e) {
    if (!(e instanceof APIError)) throw e;
    return { errors: { currentPassword: say('This is not your current password.', 'هذه ليست كلمة مرورك الحالية.') } };
  }
  await audit({ actorId: me.user.id, action: 'password.changed' });
  after(() => sendMail('changed', me.user, `/${me.user.kind === 'staff' ? 'staff' : 'account'}/forgot`));
  return { ok: true, message: say('Password changed. Other devices have been signed out.', 'تم تغيير كلمة المرور، وسُجّل خروج الأجهزة الأخرى.') };
}

export async function signOutElsewhere(langIn: string, _: FormState): Promise<FormState> {
  const lang = asLang(langIn);
  const me = await current();
  if (!me) redirect(`/${lang}/account/sign-in`);
  await db().delete(sessions).where(and(eq(sessions.userId, me.user.id), ne(sessions.id, me.session.id)));
  await audit({ actorId: me.user.id, action: 'sessions.ended_elsewhere' });
  return { ok: true, message: words(lang)('All other devices have been signed out.', 'سُجّل خروج جميع الأجهزة الأخرى.') };
}

export async function saveProfile(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireClient(lang);
  if (me.membership.role !== 'owner') {
    await audit({ actorId: me.user.id, action: 'access.refused', subjectId: me.organisation.id, detail: { area: 'profile' } });
    return { message: say('Only the account owner can change these details.', 'لا يمكن تغيير هذه البيانات إلا لصاحب الحساب.') };
  }
  const company = me.organisation.kind === 'organisation';
  const website = field(d, 'website', 300); const linkedin = field(d, 'linkedin', 300); const instagram = field(d, 'instagram', 300); const jobTitle = field(d, 'jobTitle', 120);
  const errors: Record<string, string> = {};
  if (company && website && !webAddress(website)) errors.website = say('Enter a web address such as example.com.', 'أدخل عنوان موقع مثل example.com.');
  if (company && jobTitle.length < 2) errors.jobTitle = say('Enter your role in the organisation.', 'أدخل صفتك في المؤسسة.');
  if (!company && (linkedin || !me.organisation.linkedinException) && !webAddress(linkedin, LINKEDIN)) errors.linkedin = say('Enter your LinkedIn address.', 'أدخل رابط حسابك في LinkedIn.');
  if (!company && instagram && !webAddress(instagram, INSTAGRAM)) errors.instagram = say('Enter an address that starts with instagram.com.', 'أدخل رابطاً يبدأ بـ instagram.com.');
  const phone = field(d, 'phone', 40);
  if (phone && !/^\+?[\d\s().-]{6,}$/.test(phone)) errors.phone = say('Enter a phone number with its country code.', 'أدخل رقم الهاتف مع رمز البلد.');
  if (Object.keys(errors).length) return { errors };

  // The legal name, country and registration number are not accepted here, even if the browser sends them.
  const changes = {
    address: field(d, 'address', 400) || null, phone: phone || null,
    ...(company ? { website: website ? webAddress(website) : null } : { linkedin: linkedin ? webAddress(linkedin, LINKEDIN) : null, instagram: instagram ? webAddress(instagram, INSTAGRAM) : null, ...(linkedin ? { linkedinException: null } : {}) }),
  };
  const changed = Object.entries(changes).filter(([k, v]) => me.organisation[k as keyof typeof me.organisation] !== v).map(([k]) => k);
  await db().transaction(async (tx) => {
    await tx.update(organisations).set({ ...changes, updatedAt: new Date() }).where(eq(organisations.id, me.organisation.id));
    if (company) await tx.update(memberships).set({ jobTitle }).where(eq(memberships.id, me.membership.id));
    await tx.update(users).set({ language: field(d, 'language') === 'ar' ? 'ar' : 'en', updatedAt: new Date() }).where(eq(users.id, me.user.id));
    await audit({ actorId: me.user.id, action: 'profile.updated', subjectId: me.organisation.id, detail: { fields: changed } }, tx);
  });
  revalidatePath(`/${lang}/account`, 'layout');
  return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}
