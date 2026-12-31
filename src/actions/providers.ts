'use server';

import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { db } from '@/db';
import { certificates, memberships, organisations, providerBilling, providerFiles, providerPayment, providers, providerStage, users } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { audit } from '@/lib/audit';
import { field, isEmail, words, type FormState } from '@/lib/form';
import { asLang } from '@/lib/i18n';
import { handOver, newCode } from '@/lib/links';
import { accreditedValues, tellAccredited, yearFrom } from '@/lib/providers';

const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const taken = (e: unknown) => ((e as { cause?: { code?: string } }).cause?.code ?? (e as { code?: string }).code) === '23505';
const find = async (id: string) => (isId(id) ? (await db().select().from(providers).where(eq(providers.id, id)))[0] : undefined);
const fresh = (lang: string) => revalidatePath(`/${lang}/staff`, 'layout');

/** Stage, active or not, paid or not, and the accreditation dates. */
export async function saveStatus(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireFull(lang); const p = await find(id);
  if (!p) return { message: say('This provider was not found.', 'لم يُعثر على هذا المزوّد.') };
  const stage = providerStage.enumValues.find((s) => s === field(d, 'stage')); const payment = providerPayment.enumValues.find((s) => s === field(d, 'payment')); const billing = providerBilling.enumValues.find((s) => s === field(d, 'billing')) ?? p.billing;
  const on = field(d, 'accreditedOn', 10), until = field(d, 'accreditedUntil', 10), number = field(d, 'number', 60).toUpperCase();
  const errors: Record<string, string> = {};
  if (!stage || !payment) return { message: say('Choose a status.', 'اختر الحالة.') };
  if (on && !isDay(on)) errors.accreditedOn = say('Choose a date.', 'اختر التاريخ.');
  if (until && !isDay(until)) errors.accreditedUntil = say('Choose a date.', 'اختر التاريخ.');
  if (on && until && until <= on) errors.accreditedUntil = say('This must be after the start date.', 'يجب أن يكون بعد تاريخ البداية.');
  if (number && !/^[A-Z0-9][A-Z0-9/._-]{3,59}$/.test(number)) errors.number = say('Use at least 4 characters: English letters, numbers and dashes, with no spaces.', 'استخدم 4 خانات على الأقل: أحرف إنجليزية وأرقام وشرطات من دون مسافات.');
  if (Object.keys(errors).length) return { errors };
  const dates = { number: number || null, accreditedOn: on || null, accreditedUntil: until || null };
  const values = { stage, payment, billing, active: field(d, 'active') !== 'no', ...dates, ...(stage === 'accredited' ? await accreditedValues({ ...p, ...dates }) : {}) };
  const changed = Object.entries(values).filter(([k, v]) => p[k as keyof typeof p] !== v).map(([k]) => k);
  try {
    await db().transaction(async (tx) => {
      await tx.update(providers).set(values).where(eq(providers.id, id));
      if (changed.length) await audit({ actorId: me.user.id, action: 'provider.status', subjectId: id, detail: { name: p.name, stage, payment, active: values.active, fields: changed } }, tx);
    });
  } catch (e) {
    if (taken(e)) return { errors: { number: say('Another provider already has this number.', 'هذا الرقم مستخدم لمزوّد آخر.') } };
    throw e;
  }
  if (stage === 'accredited' && p.stage !== 'accredited') after(() => tellAccredited(p.organisationId));
  fresh(lang);
  return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}

/** The one-press changes in the list of providers. */
export async function quickStatus(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireFull(lang); const p = await find(id); const act = field(d, 'do');
  const change = act === 'paid' || act === 'due' ? { payment: act } as const : act === 'on' || act === 'off' ? { active: act === 'on' }
    : act === 'renew' && p?.accreditedUntil ? { accreditedUntil: yearFrom(new Date(Date.parse(`${p.accreditedUntil}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)) } : null;
  if (!p || !change) return { message: say('Nothing was changed.', 'لم يتغير شيء.') };
  await db().transaction(async (tx) => {
    await tx.update(providers).set(change).where(eq(providers.id, id));
    await audit({ actorId: me.user.id, action: 'provider.status', subjectId: id, detail: { name: p.name, ...change } }, tx);
  });
  fresh(lang);
  return { ok: true };
}

/** Opens a sign-in account for a provider that has none, and gives the link to pass on. */
export async function openAccount(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireFull(lang); const p = await find(id);
  if (!p) return { message: say('This provider was not found.', 'لم يُعثر على هذا المزوّد.') };
  if (p.organisationId) {
    // The account exists but nobody has opened it yet: a new link takes the place of the one before.
    const [who] = await db().select({ u: users }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(and(eq(memberships.organisationId, p.organisationId), eq(memberships.role, 'owner'), isNull(memberships.revokedAt)));
    if (!who || who.u.emailVerified || who.u.disabledAt) return { message: say('This provider already has an account. Refresh the page.', 'لهذا المزوّد حساب بالفعل. حدّث الصفحة.') };
    const again = await db().transaction(async (tx) => {
      await audit({ actorId: me.user.id, action: 'client.invited_again', subjectId: who.u.id, detail: { client: p.name } }, tx);
      return newCode('client_invite', who.u.id, tx);
    });
    return { ok: true, message: say('Send them this link. The earlier one no longer works.', 'أرسل إليه هذا الرابط. الرابط السابق لم يعد يعمل.'), link: await handOver('client_invite', who.u, again) };
  }
  const person = { name: field(d, 'name', 120), email: field(d, 'email').toLowerCase(), language: field(d, 'language') === 'ar' ? 'ar' : 'en' };
  const errors: Record<string, string> = {};
  if (person.name.length < 2) errors.name = say('Enter the full name.', 'أدخل الاسم الكامل.');
  if (!isEmail(person.email)) errors.email = say('Enter an email address such as name@example.com.', 'أدخل بريداً إلكترونياً مثل name@example.com.');
  if (Object.keys(errors).length) return { errors };
  const userId = randomUUID();
  const code = await db().transaction(async (tx) => {
    const [free] = await tx.select().from(providers).where(and(eq(providers.id, id), isNull(providers.organisationId))).for('update');
    if (!free) return null;
    const [added] = await tx.insert(users).values({ id: userId, ...person }).onConflictDoNothing({ target: users.email }).returning({ id: users.id });
    if (!added) return null;
    const [org] = await tx.insert(organisations).values({ kind: p.kind, legalName: p.name, country: p.country, website: p.website, phone: p.phone, ...(p.kind === 'organisation' ? { registrationException: 'Added by staff' } : { linkedinException: 'Added by staff' }) }).returning();
    await tx.insert(memberships).values({ organisationId: org.id, userId, role: 'owner' });
    await tx.update(providers).set({ organisationId: org.id }).where(eq(providers.id, id));
    await audit({ actorId: me.user.id, action: 'client.invited', subjectId: userId, detail: { client: p.name } }, tx);
    return newCode('client_invite', userId, tx);
  });
  if (!code) return { errors: { email: say('This address already has an account.', 'لهذا البريد حساب بالفعل.') } };
  return { ok: true, message: say('Account made. Send them this link.', 'أُنشئ الحساب. أرسل إليه هذا الرابط.'), link: await handOver('client_invite', { id: userId, ...person }, code) };
}

export async function decideLogo(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang);
  const yes = field(d, 'do') === 'approve';
  const [f] = isId(id) ? await db().select().from(providerFiles).where(and(eq(providerFiles.id, id), eq(providerFiles.kind, 'logo'))) : [];
  if (!f?.providerId) return { message: say('This was not found. Refresh the page.', 'لم يُعثر على المطلوب. حدّث الصفحة.') };
  await db().transaction(async (tx) => {
    if (yes) {
      await tx.delete(providerFiles).where(and(eq(providerFiles.kind, 'logo'), eq(providerFiles.providerId, f.providerId!), eq(providerFiles.approved, true)));
      await tx.update(providerFiles).set({ approved: true }).where(eq(providerFiles.id, id));
    } else await tx.delete(providerFiles).where(eq(providerFiles.id, id));
    await audit({ actorId: me.user.id, action: yes ? 'logo.approved' : 'logo.removed', subjectId: f.providerId }, tx);
  });
  fresh(lang);
  return { ok: true };
}

export async function removeFile(langIn: string, id: string, _: FormState): Promise<FormState> {
  const lang = asLang(langIn); const me = await requireFull(lang);
  if (!isId(id)) return null;
  await db().transaction(async (tx) => {
    const [f] = await tx.delete(providerFiles).where(eq(providerFiles.id, id)).returning();
    if (f) await audit({ actorId: me.user.id, action: f.kind === 'resource' ? 'library.removed' : 'agreement.removed', subjectId: f.providerId ?? f.id, detail: { title: f.title } }, tx);
  });
  fresh(lang);
  return { ok: true };
}

/** The title and who can see a file. The file itself is replaced by uploading another. */
export async function editFile(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang);
  const [f] = isId(id) ? await db().select().from(providerFiles).where(eq(providerFiles.id, id)) : [];
  const title = field(d, 'title', 200);
  if (!f || f.kind === 'logo') return { message: say('This file was not found.', 'لم يُعثر على هذا الملف.') };
  if (title.length < 2) return { errors: { title: say('Enter a title.', 'أدخل عنواناً.') } };
  await db().transaction(async (tx) => {
    await tx.update(providerFiles).set({ title, titleAr: d.has('titleAr') ? field(d, 'titleAr', 200) || null : f.titleAr, description: d.has('description') ? field(d, 'description', 500) || null : f.description, ...(f.kind === 'file' ? { shared: d.get('shared') === 'on' } : {}) }).where(eq(providerFiles.id, id));
    await audit({ actorId: me.user.id, action: 'file.changed', subjectId: f.providerId ?? f.id, detail: { title } }, tx);
  });
  fresh(lang);
  return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}

export async function markPaid(langIn: string, providerId: string, _: FormState): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang);
  if (!isId(providerId)) return null;
  const n = await db().transaction(async (tx) => {
    const rows = await tx.update(certificates).set({ paid: true }).where(and(eq(certificates.providerId, providerId), eq(certificates.paid, false))).returning({ id: certificates.id });
    if (rows.length) await audit({ actorId: me.user.id, action: 'certificate.paid', subjectId: providerId, detail: { count: rows.length } }, tx);
    return rows.length;
  });
  fresh(lang);
  return { ok: true, message: say(`Certificates marked as paid: ${n}`, `شهادات سُجّلت مدفوعة: ${n}`) };
}
