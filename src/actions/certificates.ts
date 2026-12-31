'use server';

import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/db';
import { accreditationRecords, certificateBatches, certificates } from '@/db/schema';
import { requireClient, requireFull } from '@/lib/access';
import { audit } from '@/lib/audit';
import { readExtras } from '@/lib/certificate-extras';
import { fromFile, fromText, issue, newCertificateNumber, printable, tidyName, type Entry } from '@/lib/certificates';
import { field, words, type FormState } from '@/lib/form';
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
  const r = await issue({ ...who, extras, key: field(d, 'key', 36), recordId: isId(field(d, 'recordId')) ? field(d, 'recordId') : randomUUID(), completedOn: field(d, 'completedOn', 10), hours: field(d, 'hours', 10), entries });
  if ('problem' in r) return r.problem.field ? { errors: { [r.problem.field]: r.problem.text[lang] } } : { message: r.problem.text[lang] };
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
    const [n] = await tx.insert(certificates).values({ ...same, batchId, number, learner, issuedOn: today() }).returning();
    await tx.update(certificates).set({ status: 'replaced', replacedBy: number, statusAt: new Date() }).where(eq(certificates.id, c.id));
    await audit({ actorId: me.user.id, action: 'certificate.replaced', subjectId: c.id, detail: { number: c.number, by: number } }, tx);
    return n;
  }) : null;
  if (!made) return { message: say('Nothing was changed.', 'لم يتغير شيء.') };
  revalidatePath(`/${lang}`, 'layout');
  redirect(`/${lang}/staff/certificates/${made.id}`);
}
