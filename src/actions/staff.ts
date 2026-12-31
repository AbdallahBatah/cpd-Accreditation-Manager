'use server';

import { randomUUID } from 'node:crypto';
import { APIError } from 'better-auth/api';
import { and, eq, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/db';
import { enquiries, enquiryStatus, sessions, staffMembers, staffRole, twoFactors, users } from '@/db/schema';
import { current, requireStaff, type StaffRole } from '@/lib/access';
import { audit } from '@/lib/audit';
import { auth, staffReady } from '@/lib/auth';
import { mayRead, rolesClash } from '@/lib/roles';
import { field, isEmail, secretField, words, type FormState } from '@/lib/form';
import { asLang, type Lang } from '@/lib/i18n';
import { sendMail } from '@/lib/mail';
import { clearTries, tooMany } from '@/lib/throttle';
import { cancelTokens, issueToken } from '@/lib/tokens';

const code = (d: FormData) => field(d, 'code', 20).replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/\s/g, '');

export type SetUp = { error?: string; uri?: string; key?: string; codes?: string[] } | null;

/** First half of turning on two-step sign-in: check the password, then show the code to scan. */
export async function beginTwoStep(langIn: string, _: SetUp, d: FormData): Promise<SetUp> {
  const lang = asLang(langIn);
  const me = await current();
  if (!me || me.user.kind !== 'staff') redirect(`/${lang}/staff/sign-in`);
  if (me.user.twoFactorEnabled) redirect(`/${lang}/staff`);
  if (await tooMany(`set-up:${me.user.id}`, 8, 15)) return { error: words(lang)('Too many tries. Please wait 15 minutes.', 'محاولات كثيرة. يرجى الانتظار 15 دقيقة.') };
  try {
    const r = await auth().api.enableTwoFactor({ body: { password: secretField(d, 'password'), method: 'totp' }, headers: await headers() });
    if (!('totpURI' in r) || !r.totpURI) throw new Error('No set-up code was returned');
    return { uri: r.totpURI, key: new URL(r.totpURI).searchParams.get('secret') ?? '', codes: r.backupCodes };
  } catch (e) {
    if (!(e instanceof APIError)) throw e;
    return { error: words(lang)('The password is not right.', 'كلمة المرور غير صحيحة.') };
  }
}

export async function finishTwoStep(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn);
  const me = await current();
  if (!me || me.user.kind !== 'staff') redirect(`/${lang}/staff/sign-in`);
  if (await tooMany(`set-up-code:${me.user.id}`, 10, 15)) return { message: words(lang)('Too many tries. Please wait 15 minutes.', 'محاولات كثيرة. يرجى الانتظار 15 دقيقة.') };
  try {
    await auth().api.verifyTOTP({ body: { code: code(d) }, headers: await headers() });
  } catch (e) {
    if (!(e instanceof APIError)) throw e;
    return { errors: { code: words(lang)('This code is not right. Use the newest one in the app.', 'الرمز غير صحيح. استخدم أحدث رمز في التطبيق.') } };
  }
  // A session opened with only a password must not outlive the change. The person signs in again with both steps.
  await db().delete(sessions).where(eq(sessions.userId, me.user.id));
  await audit({ actorId: me.user.id, action: 'staff.two_step_on' });
  redirect(`/${lang}/staff/sign-in?done=two-step`);
}

export async function secondStep(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  if (!staffReady()) return { message: say('Accounts are not open yet.', 'الحسابات غير متاحة بعد.') };
  const value = code(d);
  let userId: string; let email: string;
  const backup = !/^\d{6}$/.test(value);
  try {
    const h = await headers();
    const r = backup ? await auth().api.verifyBackupCode({ body: { code: value }, headers: h }) : await auth().api.verifyTOTP({ body: { code: value }, headers: h });
    userId = r.user.id; email = r.user.email;
  } catch (e) {
    if (!(e instanceof APIError)) throw e;
    const c = e.body?.code;
    await audit({ action: 'sign_in.second_step_failed', detail: { reason: c ?? 'unknown' } });
    if (c === 'INVALID_CODE' || c === 'INVALID_BACKUP_CODE') return { errors: { code: say('This code is not right.', 'الرمز غير صحيح.') } };
    if (c === 'ACCOUNT_TEMPORARILY_LOCKED') return { message: say('Too many wrong codes. Please wait 15 minutes.', 'رموز خاطئة كثيرة. يرجى الانتظار 15 دقيقة.') };
    redirect(`/${lang}/staff/sign-in?done=again`);
  }
  await clearTries(`sign-in:${email}`);
  await audit({ actorId: userId, action: 'sign_in.succeeded', detail: { secondStep: backup ? 'backup code' : 'app' } });
  redirect(`/${lang}/staff`);
}

function readRoles(d: FormData, lang: Lang): { roles: StaffRole[] } | { problem: string } {
  const say = words(lang);
  const roles = staffRole.enumValues.filter((r) => d.getAll('roles').includes(r));
  if (!roles.length) return { problem: say('Choose at least one role.', 'اختر دوراً واحداً على الأقل.') };
  if (rolesClash(roles)) return { problem: say('System manager must be the only role, and finance cannot be combined with administration.', 'يجب أن يكون دور مدير النظام منفرداً، ولا يجوز الجمع بين المالية والإدارة.') };
  return { roles };
}

export async function inviteStaff(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireStaff(lang, ['system']);
  const name = field(d, 'name', 120); const email = field(d, 'email').toLowerCase(); const language = field(d, 'language') === 'ar' ? 'ar' : 'en';
  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = say('Enter the full name.', 'أدخل الاسم الكامل.');
  if (!isEmail(email)) errors.email = say('Enter an email address such as name@example.com.', 'أدخل بريداً إلكترونياً مثل name@example.com.');
  const picked = readRoles(d, lang);
  if ('problem' in picked) errors.roles = picked.problem;
  if ('problem' in picked || Object.keys(errors).length) return { errors };
  const id = randomUUID();
  const token = await db().transaction(async (tx) => {
    const [added] = await tx.insert(users).values({ id, name, email, language, kind: 'staff' }).onConflictDoNothing({ target: users.email }).returning({ id: users.id });
    if (!added) return null;
    await tx.insert(staffMembers).values({ userId: id, roles: picked.roles });
    await audit({ actorId: me.user.id, action: 'staff.invited', subjectId: id, detail: { roles: picked.roles } }, tx);
    return issueToken(id, 'staff_invite', tx);
  });
  if (!token) return { errors: { email: say('This address already has an account.', 'لهذا البريد حساب بالفعل.') } };
  const sent = await sendMail('invite', { email, name, language }, `/staff/accept?token=${token}`);
  revalidatePath(`/${lang}/staff/people`);
  return { ok: sent, message: sent ? say('Invitation sent.', 'أُرسلت الدعوة.') : say('The account was made, but the email could not be sent. Try "Send a new invitation" in the list.', 'أُنشئ الحساب، لكن تعذّر إرسال البريد. جرّب «إرسال دعوة جديدة» من القائمة.') };
}

export async function changeStaff(langIn: string, userId: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireStaff(lang, ['system']);
  if (userId === me.user.id) return { message: say('You cannot change your own access. Ask another system manager.', 'لا يمكنك تغيير صلاحياتك بنفسك. اطلب ذلك من مدير نظام آخر.') };
  const [u] = await db().select().from(users).where(and(eq(users.id, userId), eq(users.kind, 'staff')));
  if (!u) return { message: say('This person was not found.', 'لم يُعثر على هذا الشخص.') };
  const action = field(d, 'do');
  const log = (name: string, detail?: Record<string, unknown>) => ({ actorId: me.user.id, action: name, subjectId: u.id, detail });
  let message = say('Saved.', 'تم الحفظ.');

  if (action === 'roles') {
    const picked = readRoles(d, lang);
    if ('problem' in picked) return { message: picked.problem };
    await db().transaction(async (tx) => {
      await tx.update(staffMembers).set({ roles: picked.roles }).where(eq(staffMembers.userId, u.id));
      await audit(log('staff.roles_changed', { roles: picked.roles }), tx);
    });
  } else if (action === 'disable') {
    await db().transaction(async (tx) => {
      await tx.update(users).set({ disabledAt: new Date() }).where(eq(users.id, u.id));
      await tx.delete(sessions).where(eq(sessions.userId, u.id));
      await cancelTokens(u.id, 'staff_invite', tx); await cancelTokens(u.id, 'reset_password', tx);
      await audit(log('staff.disabled'), tx);
    });
    message = say('Access removed.', 'أُلغي الوصول.');
  } else if (action === 'enable') {
    await db().transaction(async (tx) => { await tx.update(users).set({ disabledAt: null }).where(eq(users.id, u.id)); await audit(log('staff.enabled'), tx); });
  } else if (action === 'two-step') {
    await db().transaction(async (tx) => {
      await tx.delete(twoFactors).where(eq(twoFactors.userId, u.id));
      await tx.update(users).set({ twoFactorEnabled: false }).where(eq(users.id, u.id));
      await tx.delete(sessions).where(eq(sessions.userId, u.id));
      await audit(log('staff.two_step_reset'), tx);
    });
    message = say('They will set up a new phone the next time they sign in.', 'سيربط هاتفاً جديداً عند الدخول التالي.');
  } else if (action === 'invite' && !u.emailVerified && !u.disabledAt) {
    const sent = await sendMail('invite', u, `/staff/accept?token=${await issueToken(u.id, 'staff_invite')}`);
    await audit(log('staff.invited_again'));
    if (!sent) return { message: say('The email could not be sent. Check the mail settings.', 'تعذّر إرسال البريد. راجع إعدادات البريد.') };
    message = say('Invitation sent.', 'أُرسلت الدعوة.');
  } else return { message: say('Nothing was changed.', 'لم يتغير شيء.') };
  revalidatePath(`/${lang}/staff/people`);
  return { ok: true, message };
}

export async function setEnquiryStatus(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn);
  const me = await requireStaff(lang, ['sales', 'administration']);
  const status = enquiryStatus.enumValues.find((s) => s === d.get('status'));
  const [row] = /^[0-9a-f-]{36}$/.test(id) ? await db().select().from(enquiries).where(eq(enquiries.id, id)) : [];
  if (!row || !status) return { message: words(lang)('Nothing was changed.', 'لم يتغير شيء.') };
  if (!mayRead(me.roles, row.kind)) {
    await audit({ actorId: me.user.id, action: 'access.refused', subjectId: id, detail: { area: 'enquiry' } });
    return { message: words(lang)('Your role does not include this message.', 'دورك لا يشمل هذه الرسالة.') };
  }
  await db().transaction(async (tx) => {
    await tx.update(enquiries).set({ status }).where(and(eq(enquiries.id, id), ne(enquiries.status, status)));
    await audit({ actorId: me.user.id, action: 'enquiry.status', subjectId: id, detail: { from: row.status, to: status } }, tx);
  });
  revalidatePath(`/${lang}/staff/enquiries`);
  return { ok: true, message: words(lang)('Saved.', 'تم الحفظ.') };
}
