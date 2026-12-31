'use server';

import { randomUUID } from 'node:crypto';
import { APIError } from 'better-auth/api';
import { and, arrayContains, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/db';
import { enquiries, enquiryStatus, providers, sessions, staffMembers, staffRole, tasks, twoFactors, users } from '@/db/schema';
import { current, requireStaff, type StaffRole } from '@/lib/access';
import { audit } from '@/lib/audit';
import { auth, staffReady } from '@/lib/auth';
import { isFull, mayRead, rolesClash } from '@/lib/roles';
import { field, isEmail, secretField, words, type FormState, type SharedLink } from '@/lib/form';
import { asLang, type Lang } from '@/lib/i18n';
import { handOver, newCode } from '@/lib/links';
import { staffList, workCounts } from '@/lib/owners';
import { clearTries, tooMany } from '@/lib/throttle';
import { cancelTokens } from '@/lib/tokens';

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

function readRoles(d: FormData, lang: Lang, full: boolean): { roles: StaffRole[] } | { problem: string } {
  const say = words(lang);
  if (d.get('full') === 'on') return full ? { roles: [...staffRole.enumValues] } : { problem: say('Only someone with full access can give full access.', 'لا يمنح الصلاحية الكاملة إلا من يملكها.') };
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
  const picked = readRoles(d, lang, me.full);
  if ('problem' in picked) errors.roles = picked.problem;
  if ('problem' in picked || Object.keys(errors).length) return { errors };
  const id = randomUUID();
  const token = await db().transaction(async (tx) => {
    const [added] = await tx.insert(users).values({ id, name, email, language, kind: 'staff' }).onConflictDoNothing({ target: users.email }).returning({ id: users.id });
    if (!added) return null;
    await tx.insert(staffMembers).values({ userId: id, roles: picked.roles });
    await audit({ actorId: me.user.id, action: 'staff.invited', subjectId: id, detail: { roles: picked.roles } }, tx);
    return newCode('staff_invite', id, tx);
  });
  if (!token) return { errors: { email: say('This address already has an account.', 'لهذا البريد حساب بالفعل.') } };
  revalidatePath(`/${lang}/staff/people`);
  return { ok: true, message: say('Account made. Send them this link.', 'أُنشئ الحساب. أرسل إليه هذا الرابط.'), link: await handOver('staff_invite', { id, email, name, language }, token) };
}

export async function changeStaff(langIn: string, userId: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireStaff(lang, ['system']);
  if (userId === me.user.id && field(d, 'do') !== 'hand-over') return { message: say('You cannot change your own access. Ask another system manager.', 'لا يمكنك تغيير صلاحياتك بنفسك. اطلب ذلك من مدير نظام آخر.') };
  const [u] = await db().select().from(users).where(and(eq(users.id, userId), eq(users.kind, 'staff')));
  if (!u) return { message: say('This person was not found.', 'لم يُعثر على هذا الشخص.') };
  const [their] = await db().select({ roles: staffMembers.roles }).from(staffMembers).where(eq(staffMembers.userId, u.id));
  if (isFull(their?.roles ?? []) && !me.full) {
    await audit({ actorId: me.user.id, action: 'access.refused', subjectId: u.id, detail: { area: 'full access account' } });
    return { message: say('This account has full access. Only someone else with full access can change it.', 'لهذا الحساب صلاحية كاملة، ولا يغيّره إلا شخص آخر يملكها.') };
  }
  const action = field(d, 'do');
  const log = (name: string, detail?: Record<string, unknown>) => ({ actorId: me.user.id, action: name, subjectId: u.id, detail });
  let message = say('Saved.', 'تم الحفظ.'); let link: SharedLink | undefined;

  // Whoever takes over must be able to open client work. "none" leaves it for the unassigned filter to find.
  const w = (await workCounts())(u.id); const busy = w.companies + w.enquiries + w.tasks > 0; const to = field(d, 'to', 60);
  const receiver = to && to !== 'none' ? (await staffList()).find((s) => s.id === to && s.able && s.id !== u.id) : undefined;
  if ((action === 'hand-over' || (action === 'disable' && busy)) && !receiver && to !== 'none') return { errors: { to: say('Choose who takes over the work.', 'اختر من يستلم العمل.') } };
  const passOn = async (tx: Parameters<Parameters<ReturnType<typeof db>['transaction']>[0]>[0]) => {
    const ownerId = receiver?.id ?? null;
    const companies = await tx.update(providers).set({ ownerId }).where(eq(providers.ownerId, u.id)).returning({ id: providers.id });
    const messages = await tx.update(enquiries).set({ ownerId }).where(eq(enquiries.ownerId, u.id)).returning({ id: enquiries.id });
    const jobs = await tx.update(tasks).set({ assigneeId: ownerId }).where(and(eq(tasks.assigneeId, u.id), isNull(tasks.doneAt))).returning({ id: tasks.id });
    if (companies.length + messages.length + jobs.length) await audit(log('staff.work_handed', { from: u.name, to: receiver?.name ?? 'nobody', companies: companies.length, enquiries: messages.length, tasks: jobs.length }), tx);
  };

  if (action === 'hand-over') {
    await db().transaction(passOn);
    message = receiver ? say(`The work is now with ${receiver.name}.`, `انتقل العمل إلى ${receiver.name}.`) : say('The work is now unassigned.', 'أصبح العمل من دون موظف مسؤول.');
  } else if (action === 'roles') {
    const picked = readRoles(d, lang, me.full); const name = field(d, 'name', 120);
    if ('problem' in picked) return { message: picked.problem };
    await db().transaction(async (tx) => {
      if (name.length > 1 && name !== u.name) await tx.update(users).set({ name, updatedAt: new Date() }).where(eq(users.id, u.id));
      await tx.update(staffMembers).set({ roles: picked.roles }).where(eq(staffMembers.userId, u.id));
      await audit(log('staff.roles_changed', { roles: picked.roles }), tx);
    });
  } else if (action === 'disable') {
    await db().transaction(async (tx) => {
      await passOn(tx);
      await tx.update(users).set({ disabledAt: new Date() }).where(eq(users.id, u.id));
      await tx.delete(sessions).where(eq(sessions.userId, u.id));
      await cancelTokens(u.id, 'staff_invite', tx); await cancelTokens(u.id, 'reset_password', tx);
      await audit(log('staff.disabled'), tx);
    });
    message = receiver ? say(`Access removed. The work is now with ${receiver.name}.`, `أُلغي الوصول، وانتقل العمل إلى ${receiver.name}.`) : say('Access removed.', 'أُلغي الوصول.');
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
  } else if ((action === 'invite' && !u.emailVerified && !u.disabledAt) || (action === 'reset' && u.emailVerified && !u.disabledAt)) {
    const kind = action === 'invite' ? 'staff_invite' as const : 'staff_reset' as const;
    const made = await db().transaction(async (tx) => { await audit(log(action === 'invite' ? 'staff.invited_again' : 'password.link_made'), tx); return newCode(kind, u.id, tx); });
    link = await handOver(kind, u, made);
    message = say('The link is ready. Any earlier link has stopped working.', 'الرابط جاهز. توقفت أي روابط سابقة عن العمل.');
  } else return { message: say('Nothing was changed.', 'لم يتغير شيء.') };
  revalidatePath(`/${lang}/staff`, 'layout');
  return { ok: true, message, link };
}

/** Lets the first system manager take every role, once, while nobody else has full access. After that only a full account can give it. */
export async function takeFullAccess(langIn: string, _: FormState): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireStaff(lang, ['system']);
  if (me.full) redirect(`/${lang}/staff`);
  const given = await db().transaction(async (tx) => {
    await tx.select({ id: staffMembers.userId }).from(staffMembers).for('update'); // Two people asking at once: only the first gets it.
    const [other] = await tx.select({ id: users.id }).from(staffMembers).innerJoin(users, eq(users.id, staffMembers.userId))
      .where(and(arrayContains(staffMembers.roles, [...staffRole.enumValues]), isNull(users.disabledAt))).limit(1);
    if (other) return false;
    await tx.update(staffMembers).set({ roles: [...staffRole.enumValues] }).where(eq(staffMembers.userId, me.user.id));
    await audit({ actorId: me.user.id, action: 'staff.full_access_taken', subjectId: me.user.id }, tx);
    return true;
  });
  if (!given) return { message: say('Someone already has full access. Ask them to give it to you.', 'يوجد شخص لديه صلاحية كاملة بالفعل. اطلب منه منحك إياها.') };
  redirect(`/${lang}/staff?done=full`);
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
  const wanted = d.has('owner') ? field(d, 'owner', 60) || null : row.ownerId;
  const who = wanted ? (await staffList()).find((s) => s.id === wanted && (s.able || s.id === row.ownerId)) : null;
  if (wanted && !who) return { message: words(lang)('Choose someone from the list.', 'اختر موظفاً من القائمة.') };
  await db().transaction(async (tx) => {
    await tx.update(enquiries).set({ status, ownerId: wanted }).where(eq(enquiries.id, id));
    if (status !== row.status) await audit({ actorId: me.user.id, action: 'enquiry.status', subjectId: id, detail: { from: row.status, to: status } }, tx);
    if (wanted !== row.ownerId) await audit({ actorId: me.user.id, action: 'enquiry.owner', subjectId: id, detail: { to: who?.name ?? 'nobody' } }, tx);
  });
  revalidatePath(`/${lang}/staff/enquiries`);
  return { ok: true, message: words(lang)('Saved.', 'تم الحفظ.') };
}
