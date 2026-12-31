'use server';

import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { db } from '@/db';
import { accreditationRecords, certificateBatches, certificates } from '@/db/schema';
import { requireClient, requireFull } from '@/lib/access';
import { audit } from '@/lib/audit';
import { providerAccess } from '@/lib/certificate-access';
import { tooMany } from '@/lib/throttle';
import { readExtras } from '@/lib/certificate-extras';
import { fromFile, fromText, issue, newCertificateNumber, printable, tidyName, type Entry } from '@/lib/certificates';
import { mayUse } from '@/lib/designs';
import { sendCertificates } from '@/lib/jobs';
import { mailReady } from '@/lib/mail';
import { field, isEmail, words, type FormState } from '@/lib/form';
import { asLang, type Lang } from '@/lib/i18n';
import { providerOf, today } from '@/lib/providers';

const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);

async function readNames(lang: Lang, d: FormData): Promise<Entry[] | FormState> {
  const say = words(lang); const typed = d.get('names'); const file = d.get('file');
  const list = fromText(typeof typed === 'string' ? typed.slice(0, 200_000) : '');
  if (file instanceof File && file.size) {
    if (!/\.(xlsx|xlsm|csv)$/i.test(file.name) || file.size > 900_000) return { errors: { file: say('Choose an Excel (.xlsx) or CSV file smaller than 900 KB.', 'اختر ملف Excel (بامتداد xlsx) أو CSV أصغر من 900 ك.ب.') } };
    try { list.push(...fromFile(file.name, Buffer.from(await file.arrayBuffer()))); } catch { return { errors: { file: say('We could not read this file. Save it again as .xlsx or CSV and retry.', 'تعذّرت قراءة الملف. احفظه مجدداً بصيغة xlsx أو CSV وحاول ثانية.') } }; }
  }
  return list;
}

async function run(lang: Lang, d: FormData, who: { actorId: string; staff: boolean; providerId: string }, back: string): Promise<FormState> {
  const entries = await readNames(lang, d);
  if (!Array.isArray(entries)) return entries;
  const extras = await readExtras(d, who.providerId);
  if (extras && 'errors' in extras) return { errors: Object.fromEntries(Object.entries(extras.errors).map(([k, v]) => [k, v[lang]])) };
  const template = field(d, 'template', 36) || 'classic'; const send = d.get('send') === 'on';
  if (!(await mayUse(template, who.providerId))) return { errors: { template: words(lang)('Choose a design from the list.', 'اختر تصميماً من القائمة.') } };
  const r = await issue({ ...who, extras, template: template === 'classic' ? null : template, send, key: field(d, 'key', 36), recordId: isId(field(d, 'recordId')) ? field(d, 'recordId') : randomUUID(), startedOn: field(d, 'startedOn', 10), completedOn: field(d, 'completedOn', 10), days: field(d, 'days', 5), hours: field(d, 'hours', 10), entries });
  if ('problem' in r) return r.problem.field ? { errors: { [r.problem.field]: r.problem.text[lang] } } : { message: r.problem.text[lang] };
  if (send) after(() => sendCertificates(r.batchId).then(() => {}, () => {}));
  revalidatePath(`/${lang}`, 'layout');
  redirect(`${back}?batch=${r.batchId}`);
}

export async function issueAsProvider(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireClient(lang);
  if (!['owner', 'editor'].includes(me.membership.role)) return { message: say('Your role does not allow issuing certificates. Ask the account owner.', 'صلاحيتك لا تسمح بإصدار الشهادات. اطلب ذلك من صاحب الحساب.') };
  const p = await providerOf(me.organisation.id);
  if (!p) return { message: say('Certificates can be issued once the provider is accredited.', 'يمكن إصدار الشهادات بعد حصول المزوّد على الاعتماد.') };
  return run(lang, d, { actorId: me.user.id, staff: false, providerId: p.id }, `/${lang}/account/certificates`);
}

export async function issueAsStaff(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireFull(lang); const id = field(d, 'recordId');
  const [r] = isId(id) ? await db().select().from(accreditationRecords).where(eq(accreditationRecords.id, id)) : [];
  if (!r) return { errors: { recordId: say('Choose a course.', 'اختر الدورة.') } };
  return run(lang, d, { actorId: me.user.id, staff: true, providerId: r.providerId }, `/${lang}/staff/certificates`);
}

export async function revoke(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang);
  const reason = field(d, 'reason', 500);
  if (reason.length < 3) return { errors: { reason: say('Write the reason.', 'اكتب السبب.') } };
  const done = isId(id) && await db().transaction(async (tx) => {
    const [c] = await tx.update(certificates).set({ status: 'revoked', statusReason: reason, statusAt: new Date() }).where(and(eq(certificates.id, id), eq(certificates.status, 'issued'))).returning();
    if (c) await audit({ actorId: me.user.id, action: 'certificate.revoked', subjectId: c.id, detail: { number: c.number } }, tx);
    return !!c;
  });
  revalidatePath(`/${lang}`, 'layout');
  return done ? { ok: true, message: say('Revoked. The public page says so now.', 'أُلغيت الشهادة، وتظهر ملغاة الآن في الصفحة العامة.') } : { message: say('Nothing was changed.', 'لم يتغير شيء.') };
}

/** Issues a new certificate with the right name. The old number stays and points to the new one. */
export async function correctName(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang);
  const learner = tidyName(field(d, 'learner', 100));
  if (learner.length < 2 || !printable(learner)) return { errors: { learner: say('Names can use English or Arabic letters.', 'تُكتب الأسماء بأحرف عربية أو إنجليزية.') } };
  const made = isId(id) ? await db().transaction(async (tx) => {
    const [c] = await tx.select().from(certificates).where(and(eq(certificates.id, id), eq(certificates.status, 'issued'))).for('update');
    if (!c || c.learner === learner) return null;
    const batchId = randomUUID(); const number = newCertificateNumber();
    await tx.insert(certificateBatches).values({ id: batchId, providerId: c.providerId, recordId: c.recordId, issuedBy: me.user.id });
    const { id: _id, createdAt: _at, ...same } = c;
    const [n] = await tx.insert(certificates).values({ ...same, batchId, number, learner, issuedOn: today(), emailedAt: null, emailWanted: false }).returning();
    await tx.update(certificates).set({ status: 'replaced', replacedBy: number, statusAt: new Date() }).where(eq(certificates.id, c.id));
    await audit({ actorId: me.user.id, action: 'certificate.replaced', subjectId: c.id, detail: { number: c.number, by: number } }, tx);
    return n;
  }) : null;
  if (!made) return { message: say('Nothing was changed.', 'لم يتغير شيء.') };
  revalidatePath(`/${lang}`, 'layout');
  redirect(`/${lang}/staff/certificates/${made.id}`);
}

/** Sets the learner's email address and, when asked, sends the certificate to it. The provider can do this for its own certificates. */
export async function emailCertificate(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const email = field(d, 'email').toLowerCase();
  if (!isEmail(email)) return { errors: { email: say('Enter an email address such as name@example.com.', 'أدخل بريداً إلكترونياً مثل name@example.com.') } };
  const [c] = isId(id) ? await db().select().from(certificates).where(and(eq(certificates.id, id), eq(certificates.status, 'issued'))) : [];
  const who = c && await providerAccess(c.providerId);
  if (!c || !who || (!who.staff && !['owner', 'editor'].includes(who.role))) return { message: say('This certificate was not found.', 'لم يُعثر على هذه الشهادة.') };
  const send = d.get('send') === 'on';
  if (send && !mailReady()) return { message: say('Email is not switched on.', 'البريد غير مفعّل.') };
  if (send && await tooMany(`certificate-mail:${c.id}`, 5, 24 * 60)) return { message: say('This certificate was sent several times today. Try again tomorrow.', 'أُرسلت هذه الشهادة عدة مرات اليوم. حاول غداً.') };
  await db().update(certificates).set({ learnerEmail: email, ...(send && { emailWanted: true, emailedAt: null }) }).where(eq(certificates.id, c.id));
  await audit({ actorId: who.me.user.id, action: send ? 'certificate.sent' : 'certificate.email', subjectId: c.id, detail: { number: c.number } });
  if (send) after(() => sendCertificates(c.batchId).then(() => {}, () => {}));
  revalidatePath(`/${lang}`, 'layout');
  return { ok: true, message: send ? say('Saved, and the email is on its way.', 'تم الحفظ، والرسالة في طريقها.') : say('Saved.', 'تم الحفظ.') };
}
