'use server';

import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { isCountry } from '@/content/countries';
import { db } from '@/db';
import { clientRole, credentials, memberships, organisations, providers, sessions, users } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { audit } from '@/lib/audit';
import { field, isEmail, webAddress, words, type FormState } from '@/lib/form';
import { asLang, type Lang } from '@/lib/i18n';
import { handOver, newCode } from '@/lib/links';
import { addProviderFor } from '@/lib/providers';
import { cleanCode, referrerOf } from '@/lib/referrals';
import { cancelTokens } from '@/lib/tokens';

const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const gone = (lang: Lang): FormState => ({ message: words(lang)('This was not found. Refresh the page.', 'لم يُعثر على المطلوب. حدّث الصفحة.') });

function readPerson(d: FormData, lang: Lang, errors: Record<string, string>) {
  const say = words(lang);
  const v = { name: field(d, 'name', 120), email: field(d, 'email').toLowerCase(), language: field(d, 'language') === 'ar' ? 'ar' : 'en', jobTitle: field(d, 'jobTitle', 120) || null };
  if (v.name.length < 2) errors.name = say('Enter the full name.', 'أدخل الاسم الكامل.');
  if (!isEmail(v.email)) errors.email = say('Enter an email address such as name@example.com.', 'أدخل بريداً إلكترونياً مثل name@example.com.');
  return v;
}

/** Opens an account for a client. They choose their own password from the link. */
export async function inviteClient(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireStaff(lang, ['administration']);
  const errors: Record<string, string> = {};
  const person = readPerson(d, lang, errors);
  const company = field(d, 'kind') !== 'individual';
  const legalName = company ? field(d, 'legalName', 200) : person.name; const country = field(d, 'country', 2); const number = field(d, 'registrationNumber', 60);
  if (company && legalName.length < 2) errors.legalName = say('Enter the name exactly as it is registered.', 'أدخل الاسم كما هو مسجل رسمياً.');
  if (!isCountry(country)) errors.country = say('Choose a country.', 'اختر البلد.');
  const code0 = cleanCode(field(d, 'referral', 20)); const referrer = await referrerOf(code0);
  if (code0 && !referrer) errors.referral = say('No company has this code.', 'لا توجد شركة بهذا الكود.');
  if (Object.keys(errors).length) return { errors };
  const id = randomUUID();
  const code = await db().transaction(async (tx) => {
    const [added] = await tx.insert(users).values({ id, name: person.name, email: person.email, language: person.language }).onConflictDoNothing({ target: users.email }).returning({ id: users.id });
    if (!added) return null;
    const [org] = await tx.insert(organisations).values(company
      ? { kind: 'organisation', legalName, country, registrationNumber: number || null, registrationException: number ? null : 'Added by staff' }
      : { kind: 'individual', legalName, country, linkedinException: 'Added by staff' }).returning();
    await addProviderFor(org, tx, { ownerId: me.user.id, referredBy: referrer?.id });
    await tx.insert(memberships).values({ organisationId: org.id, userId: id, role: 'owner', jobTitle: company ? person.jobTitle : null });
    await audit({ actorId: me.user.id, action: 'client.invited', subjectId: id, detail: { client: legalName } }, tx);
    return newCode('client_invite', id, tx);
  });
  if (!code) return { errors: { email: say('This address already has an account.', 'لهذا البريد حساب بالفعل.') } };
  revalidatePath(`/${lang}/staff/clients`);
  return { ok: true, message: say('Account made. Send them this link.', 'أُنشئ الحساب. أرسل إليه هذا الرابط.'), link: await handOver('client_invite', { id, ...person }, code) };
}

export async function addMember(langIn: string, orgId: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireStaff(lang, ['administration']);
  const [org] = isId(orgId) ? await db().select().from(organisations).where(eq(organisations.id, orgId)) : [];
  if (!org) return gone(lang);
  const errors: Record<string, string> = {};
  const person = readPerson(d, lang, errors);
  const role = clientRole.enumValues.find((r) => r === field(d, 'role') && r !== 'owner');
  if (!role) errors.role = say('Choose what they can do.', 'اختر صلاحيته.');
  if (!role || Object.keys(errors).length) return { errors };
  const id = randomUUID();
  const code = await db().transaction(async (tx) => {
    const [added] = await tx.insert(users).values({ id, name: person.name, email: person.email, language: person.language }).onConflictDoNothing({ target: users.email }).returning({ id: users.id });
    if (!added) return null;
    await tx.insert(memberships).values({ organisationId: org.id, userId: id, role, jobTitle: person.jobTitle });
    await audit({ actorId: me.user.id, action: 'client.invited', subjectId: id, detail: { client: org.legalName, role } }, tx);
    return newCode('client_invite', id, tx);
  });
  if (!code) return { errors: { email: say('This address already has an account.', 'لهذا البريد حساب بالفعل.') } };
  revalidatePath(`/${lang}/staff`, 'layout');
  return { ok: true, message: say('Added. Send them this link.', 'أُضيف. أرسل إليه هذا الرابط.'), link: await handOver('client_invite', { id, ...person }, code) };
}

export async function changeMember(langIn: string, orgId: string, userId: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireStaff(lang, ['administration']);
  const [row] = isId(orgId) ? await db().select({ u: users, m: memberships }).from(memberships).innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.organisationId, orgId), eq(memberships.userId, userId), eq(users.kind, 'client'), isNull(memberships.revokedAt))) : [];
  if (!row) return gone(lang);
  const { u, m } = row; const action = field(d, 'do');
  const log = (name: string, detail?: Record<string, unknown>) => ({ actorId: me.user.id, action: name, subjectId: u.id, detail });
  const [hasPassword] = await db().select({ id: credentials.id }).from(credentials).where(eq(credentials.userId, u.id));
  let answer: FormState = { ok: true, message: say('Saved.', 'تم الحفظ.') };

  if ((action === 'invite' && !u.emailVerified && !u.disabledAt) || (action === 'reset' && u.emailVerified && hasPassword && !u.disabledAt)) {
    const kind = action === 'invite' ? 'client_invite' as const : 'client_reset' as const;
    const code = await db().transaction(async (tx) => { await audit(log(action === 'invite' ? 'client.invited_again' : 'password.link_made'), tx); return newCode(kind, u.id, tx); });
    answer = { ok: true, message: say('The link is ready. Any earlier link has stopped working.', 'الرابط جاهز. توقفت أي روابط سابقة عن العمل.'), link: await handOver(kind, u, code) };
  } else if (action === 'disable') {
    await db().transaction(async (tx) => {
      await tx.update(users).set({ disabledAt: new Date() }).where(eq(users.id, u.id));
      await tx.delete(sessions).where(eq(sessions.userId, u.id));
      for (const p of ['client_invite', 'reset_password', 'confirm_email'] as const) await cancelTokens(u.id, p, tx);
      await audit(log('client.disabled'), tx);
    });
    answer = { ok: true, message: say('Access removed.', 'أُلغي الوصول.') };
  } else if (action === 'enable') {
    await db().transaction(async (tx) => { await tx.update(users).set({ disabledAt: null }).where(eq(users.id, u.id)); await audit(log('client.enabled'), tx); });
  } else if (action === 'edit') {
    const errors: Record<string, string> = {}; const v = readPerson(d, lang, errors);
    if (Object.keys(errors).length) return { errors };
    const moved = v.email !== u.email;
    const [other] = moved ? await db().select({ id: users.id }).from(users).where(eq(users.email, v.email)) : [];
    if (other) return { errors: { email: say('This address already has an account.', 'لهذا البريد حساب بالفعل.') } };
    await db().transaction(async (tx) => {
      await tx.update(users).set({ name: v.name, email: v.email, language: v.language, updatedAt: new Date() }).where(eq(users.id, u.id));
      await tx.update(memberships).set({ jobTitle: v.jobTitle }).where(eq(memberships.id, m.id));
      // A new address means a new way in, so open sessions and links sent to the old one stop working.
      if (moved) { await tx.delete(sessions).where(eq(sessions.userId, u.id)); for (const p of ['client_invite', 'reset_password', 'confirm_email'] as const) await cancelTokens(u.id, p, tx); }
      await audit(log('client.person_changed', { emailChanged: moved }), tx);
    });
    if (moved) answer = { ok: true, message: u.emailVerified ? say('Saved. They now sign in with the new address.', 'تم الحفظ. يدخل الآن بالبريد الجديد.') : say('Saved. Make a new invitation link for the new address.', 'تم الحفظ. أنشئ رابط دعوة جديداً للبريد الجديد.') };
  } else if (action === 'role') {
    const role = clientRole.enumValues.find((r) => r === field(d, 'role') && r !== 'owner');
    if (!role || m.role === 'owner') return { message: say('Nothing was changed.', 'لم يتغير شيء.') };
    await db().transaction(async (tx) => { await tx.update(memberships).set({ role }).where(eq(memberships.id, m.id)); await audit(log('client.role_changed', { role }), tx); });
  } else return { message: say('Nothing was changed.', 'لم يتغير شيء.') };
  revalidatePath(`/${lang}/staff`, 'layout');
  return answer;
}

export async function saveOrganisation(langIn: string, orgId: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireStaff(lang, ['administration']);
  const [org] = isId(orgId) ? await db().select().from(organisations).where(eq(organisations.id, orgId)) : [];
  if (!org) return gone(lang);
  const legalName = field(d, 'legalName', 200); const country = field(d, 'country', 2); const website = field(d, 'website', 300); const number = field(d, 'registrationNumber', 60);
  const errors: Record<string, string> = {};
  if (legalName.length < 2) errors.legalName = say('Enter the name exactly as it is registered.', 'أدخل الاسم كما هو مسجل رسمياً.');
  if (!isCountry(country)) errors.country = say('Choose a country.', 'اختر البلد.');
  if (website && !webAddress(website)) errors.website = say('Enter a web address such as example.com.', 'أدخل عنوان موقع مثل example.com.');
  if (Object.keys(errors).length) return { errors };
  const changes = { legalName, country, phone: field(d, 'phone', 40) || null, website: website ? webAddress(website) : null, address: field(d, 'address', 400) || null,
    ...(org.kind === 'organisation' ? { registrationNumber: number || null, registrationException: number ? null : org.registrationException ?? 'Added by staff' } : {}) };
  const changed = Object.entries(changes).filter(([k, v]) => org[k as keyof typeof org] !== v).map(([k]) => k);
  await db().transaction(async (tx) => {
    await tx.update(organisations).set({ ...changes, updatedAt: new Date() }).where(eq(organisations.id, org.id));
    // The provider record carries the same name, unless it was given a different one.
    if (org.legalName !== legalName) await tx.update(providers).set({ name: legalName }).where(and(eq(providers.organisationId, org.id), eq(providers.name, org.legalName)));
    await audit({ actorId: me.user.id, action: 'client.details_changed', subjectId: org.id, detail: { client: legalName, fields: changed } }, tx);
  });
  revalidatePath(`/${lang}/staff`, 'layout');
  return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}
