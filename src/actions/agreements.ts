'use server';

import { and, eq, isNull, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import sharp from 'sharp';
import { db } from '@/db';
import { agreements, agreementTexts, providers } from '@/db/schema';
import { requireClient, requireStaff } from '@/lib/access';
import { fillText, fingerprint } from '@/lib/agreements';
import { isId } from '@/lib/applications';
import { audit } from '@/lib/audit';
import { day } from '@/lib/certificate-pdf';
import { field, words, type FormState } from '@/lib/form';
import { asLang, type Lang } from '@/lib/i18n';
import { peopleOf } from '@/lib/jobs';
import { sendMail, tellStaff } from '@/lib/mail';
import { providerOf, today } from '@/lib/providers';

const MOST = 60_000; const fresh = (lang: Lang) => revalidatePath(`/${lang}`, 'layout');
function text(lang: Lang, d: FormData) {
  const say = words(lang); const title = field(d, 'title', 200), body = field(d, 'body', MOST + 1).replace(/\r\n/g, '\n'); const errors: Record<string, string> = {};
  if (title.length < 3) errors.title = say('Enter a title.', 'أدخل العنوان.'); if (body.length < 30) errors.body = say('Paste the full text of the agreement.', 'الصق نص الاتفاقية كاملاً.'); if (body.length > MOST) errors.body = say('This text is too long.', 'النص أطول من المسموح.');
  return { title, body, errors };
}

export async function saveText(langIn: string, id: string | null, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const me = await requireStaff(lang, ['administration']); const { title, body, errors } = text(lang, d); if (Object.keys(errors).length) return { errors };
  const values = { title, body, updatedBy: me.user.id, updatedAt: new Date() }; const [row] = id ? (isId(id) ? await db().update(agreementTexts).set(values).where(eq(agreementTexts.id, id)).returning() : []) : await db().insert(agreementTexts).values(values).returning();
  if (row) await audit({ actorId: me.user.id, action: 'agreement.text_saved', subjectId: row.id, detail: { title } }); fresh(lang); return { ok: true, message: words(lang)('Saved. Agreements already sent keep their own wording.', 'تم الحفظ. الاتفاقيات المُرسلة من قبل تحتفظ بنصها.') };
}
export async function removeText(langIn: string, id: string): Promise<FormState> {
  const lang = asLang(langIn); const me = await requireStaff(lang, ['administration']); const [row] = isId(id) ? await db().delete(agreementTexts).where(eq(agreementTexts.id, id)).returning() : [];
  if (row) await audit({ actorId: me.user.id, action: 'agreement.text_saved', subjectId: id, detail: { title: row.title, removed: true } }); fresh(lang); return { ok: true };
}

export async function sendAgreement(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireStaff(lang, ['administration']); const { title, body, errors } = text(lang, d); const to = field(d, 'provider', 40), key = field(d, 'key', 40);
  const [p] = isId(to) ? await db().select().from(providers).where(eq(providers.id, to)) : []; if (!p) errors.provider = say('Choose a company.', 'اختر الشركة.'); else if (!p.organisationId) errors.provider = say('This company has no account yet. Invite its owner first.', 'لا حساب لهذه الشركة بعد. ادعُ المسؤول عنها أولاً.');
  if (Object.keys(errors).length) return { errors }; if (!isId(key)) return { message: say('Refresh the page and try again.', 'حدّث الصفحة وحاول مرة أخرى.') };
  const row = await db().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(720431)`); const [same] = await tx.select().from(agreements).where(eq(agreements.id, key)); if (same) return same; const year = today().slice(0, 4);
    const [last] = await tx.select({ n: sql<number>`coalesce(max(right(${agreements.number}, 6)::int), 0)::int` }).from(agreements).where(sql`${agreements.number} like ${`AGR-${year}-%`}`); const number = `AGR-${year}-${String(last.n + 1).padStart(6, '0')}`;
    const full = fillText(body, { company: p.name, number: p.number ?? '', date: day(today()) }); const name = fillText(title, { company: p.name, number: p.number ?? '', date: day(today()) });
    const [made] = await tx.insert(agreements).values({ id: key, number, providerId: p.id, title: name, body: full, fingerprint: fingerprint(name, full), sentBy: me.user.id }).returning(); await audit({ actorId: me.user.id, action: 'agreement.sent', subjectId: p.id, detail: { number, title: name, company: p.name } }, tx); return made;
  });
  after(async () => { for (const x of await peopleOf(p.organisationId, ['owner'])) await sendMail('agreement', x, `/account/agreements/${row.id}`, [row.title]); }); fresh(lang); redirect(`/${lang}/staff/agreements/${row.id}?done=sent`);
}
export async function cancelAgreement(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireStaff(lang, ['administration']); const reason = field(d, 'reason', 500); if (reason.length < 3) return { errors: { reason: say('Write the reason.', 'اكتب السبب.') } };
  const [a] = isId(id) ? await db().update(agreements).set({ state: 'cancelled', reason, closedAt: new Date() }).where(and(eq(agreements.id, id), eq(agreements.state, 'sent'))).returning() : []; if (!a) return { message: say('It was already answered.', 'تم الرد عليها من قبل.') };
  await audit({ actorId: me.user.id, action: 'agreement.cancelled', subjectId: a.providerId, detail: { number: a.number, reason } }); fresh(lang); return { ok: true };
}

const answered = (lang: Lang) => ({ message: words(lang)('This agreement can no longer be signed. Refresh the page.', 'لم يعد بالإمكان توقيع هذه الاتفاقية. حدّث الصفحة.') });
export async function signAgreement(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireClient(lang); const p = await providerOf(me.organisation.id); if (!p || !isId(id)) return answered(lang); if (me.membership.role !== 'owner') return { message: say('Only the account owner can sign.', 'التوقيع لمالك الحساب فقط.') };
  const signedName = field(d, 'name', 120), signedRole = field(d, 'role', 120), drawn = field(d, 'signature', 400_000), seen = field(d, 'fingerprint', 64); const errors: Record<string, string> = {};
  if (signedName.length < 3) errors.name = say('Type your full name.', 'اكتب اسمك الكامل.'); if (signedRole.length < 2) errors.role = say('Type your position.', 'اكتب منصبك.'); if (d.get('agree') !== 'on') errors.agree = say('Tick the box to sign.', 'ضع العلامة للتوقيع.'); if (Object.keys(errors).length) return { errors };
  let signature: Buffer | null = null;
  if (drawn) try { if (!drawn.startsWith('data:image/png;base64,')) throw 0; signature = await sharp(Buffer.from(drawn.slice(22), 'base64'), { limitInputPixels: 4_000_000 }).resize(700, 260, { fit: 'inside', withoutEnlargement: true }).png().toBuffer(); } catch { return { message: say('The drawing could not be read. Clear it and draw again.', 'تعذرت قراءة الرسم. امسحه وارسمه مرة أخرى.') }; }
  // Only the wording that was on the screen can be signed.
  const [a] = await db().update(agreements).set({ state: 'signed', signedBy: me.user.id, signedName, signedRole, signature, closedAt: new Date() }).where(and(eq(agreements.id, id), eq(agreements.providerId, p.id), eq(agreements.state, 'sent'), eq(agreements.fingerprint, seen), isNull(agreements.signedBy))).returning(); if (!a) return answered(lang);
  await audit({ actorId: me.user.id, action: 'agreement.signed', subjectId: p.id, detail: { number: a.number, name: signedName, fingerprint: a.fingerprint } }); after(() => tellStaff('staffSigned', ['administration'], `/staff/agreements/${id}`)); fresh(lang); return { ok: true };
}
export async function declineAgreement(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireClient(lang); const p = await providerOf(me.organisation.id); const reason = field(d, 'reason', 1000); if (!p || !isId(id) || me.membership.role !== 'owner') return answered(lang); if (reason.length < 3) return { errors: { reason: say('Tell us why.', 'اكتب السبب.') } };
  const [a] = await db().update(agreements).set({ state: 'declined', reason, signedBy: me.user.id, closedAt: new Date() }).where(and(eq(agreements.id, id), eq(agreements.providerId, p.id), eq(agreements.state, 'sent'))).returning(); if (!a) return answered(lang);
  await audit({ actorId: me.user.id, action: 'agreement.declined', subjectId: p.id, detail: { number: a.number } }); after(() => tellStaff('staffSigned', ['administration'], `/staff/agreements/${id}`)); fresh(lang); return { ok: true };
}
