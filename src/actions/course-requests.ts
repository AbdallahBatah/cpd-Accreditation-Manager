'use server';

import { randomUUID } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { serviceBySlug } from '@/content/services';
import { db } from '@/db';
import { accreditationRecords, courseRequests, invoices, providers } from '@/db/schema';
import { requireClient, requireFull, requireStaff } from '@/lib/access';
import { isId } from '@/lib/applications';
import { audit } from '@/lib/audit';
import { usedCourses } from '@/lib/charging';
import { openRequest, type RequestState } from '@/lib/course-requests';
import { field, words, type FormState } from '@/lib/form';
import { asLang, type Lang } from '@/lib/i18n';
import { peopleOf } from '@/lib/jobs';
import { sendMail, tellStaff } from '@/lib/mail';
import { accreditedValues, providerOf, tellAccredited, today } from '@/lib/providers';
import { cleanReference } from '@/lib/records';
import { tooMany } from '@/lib/throttle';
import { makeInvoice } from './money';

const latin = (v: string) => v.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace('٫', '.');
const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const badHours = (h: string) => !(Number(h) > 0 && Number(h) < 10_000 && Number.isInteger(Number(h) * 4));
const fresh = (lang: Lang) => revalidatePath(`/${lang}`, 'layout');

export async function askForCourse(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireClient(lang); const p = await providerOf(me.organisation.id);
  if (!p || !['owner', 'editor'].includes(me.membership.role)) return { message: say('Your role does not allow this.', 'صلاحيتك لا تسمح بذلك.') };
  if (!p.active || ['applied', 'rejected', 'suspended'].includes(p.stage)) return { message: say('New courses can be requested once your account is accepted.', 'يمكن طلب دورات جديدة بعد قبول حسابك.') };
  const title = field(d, 'title', 300), category = field(d, 'category', 60), hours = latin(field(d, 'hours', 10)), learners = latin(field(d, 'learners', 7)), startsOn = field(d, 'startsOn', 10); const errors: Record<string, string> = {};
  if (title.length < 3) errors.title = say('Enter the name of the course.', 'أدخل اسم الدورة.');
  if (!serviceBySlug(category)) errors.category = say('Choose a category.', 'اختر الفئة.');
  if (!hours || badHours(hours)) errors.hours = say('Enter hours in quarters, such as 12 or 7.25.', 'أدخل الساعات بأرباع الساعة، مثل 12 أو 7.25.');
  if (learners && !/^\d{1,6}$/.test(learners)) errors.learners = say('Enter a whole number.', 'أدخل عدداً صحيحاً.');
  if (startsOn && !isDay(startsOn)) errors.startsOn = say('Choose a date.', 'اختر التاريخ.');
  if (field(d, 'about', 4000).length < 10) errors.about = say('Describe the course in a sentence or two.', 'صف الدورة بجملة أو جملتين.');
  if (Object.keys(errors).length) return { errors, message: say('Some details need correcting.', 'بعض البيانات تحتاج إلى تصحيح.') };
  if (await tooMany(`course-request:${p.id}`, 40, 24 * 60)) return { message: say('Many requests were sent today. Send the rest tomorrow, or write to us.', 'أُرسلت طلبات كثيرة اليوم. أرسل الباقي غداً أو راسلنا.') };
  const key = field(d, 'key', 40); const id = isId(key) ? key : randomUUID();
  const [row] = await db().insert(courseRequests).values({ id, providerId: p.id, title, category, hours, deliveryMode: field(d, 'deliveryMode', 120) || null, language: field(d, 'language', 60) || null, trainers: field(d, 'trainers', 400) || null, learners: learners ? Number(learners) : null, startsOn: startsOn || null, about: field(d, 'about', 4000), createdBy: me.user.id }).onConflictDoNothing().returning({ id: courseRequests.id });
  if (row) { await audit({ actorId: me.user.id, action: 'course_request.sent', subjectId: id, detail: { provider: p.name, title } }); after(() => tellStaff('staffCourse', ['administration'], `/staff/course-requests/${id}`)); }
  fresh(lang); redirect(`/${lang}/account/course-requests?done=1#r-${id}`);
}

export async function withdrawCourse(langIn: string, id: string): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireClient(lang); const p = await providerOf(me.organisation.id); if (!p || !isId(id) || !['owner', 'editor'].includes(me.membership.role)) return null;
  const [r] = await db().update(courseRequests).set({ state: 'cancelled', changedAt: new Date() }).where(and(eq(courseRequests.id, id), eq(courseRequests.providerId, p.id), inArray(courseRequests.state, ['sent', 'accepted', 'papers']))).returning();
  if (!r) return { message: say('This request can no longer be withdrawn. Write to us instead.', 'لم يعد بالإمكان سحب هذا الطلب. راسلنا بدلاً من ذلك.') };
  await audit({ actorId: me.user.id, action: 'course_request.changed', subjectId: id, detail: { title: r.title, state: 'cancelled' } }); fresh(lang); return { ok: true };
}

const tell = (organisationId: string | null, title: string) => after(async () => { for (const x of await peopleOf(organisationId, ['owner', 'editor'])) await sendMail('courseUpdate', x, '/account/course-requests', [title]); });
const get = async (id: string) => (isId(id) ? (await db().select({ r: courseRequests, p: providers }).from(courseRequests).innerJoin(providers, eq(providers.id, courseRequests.providerId)).where(eq(courseRequests.id, id)))[0] : undefined);
const gone = (lang: Lang) => ({ message: words(lang)('This request was already decided or does not exist.', 'هذا الطلب محسوم من قبل أو غير موجود.') });
async function move(id: string, set: Partial<typeof courseRequests.$inferInsert> & { state: RequestState }, by: string, detail: Record<string, unknown>) {
  const [r] = await db().update(courseRequests).set({ ...set, changedAt: new Date(), changedBy: by }).where(and(eq(courseRequests.id, id), inArray(courseRequests.state, openRequest))).returning();
  if (r) await audit({ actorId: by, action: 'course_request.changed', subjectId: id, detail: { ...detail, title: r.title, state: set.state } }); return r;
}

/** Accept, ask for documents or decline. A note is always sent to the provider with it. */
export async function answerCourse(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireStaff(lang, ['administration']); const w = await get(id); if (!w) return gone(lang);
  const to = (['accepted', 'papers', 'declined'] as const).find((x) => x === field(d, 'to', 12)); const note = field(d, 'note', 2000);
  if (!to) return { errors: { to: say('Choose an answer.', 'اختر الرد.') } };
  if (to !== 'accepted' && note.length < 3) return { errors: { note: to === 'papers' ? say('List the documents that are needed.', 'اكتب المستندات المطلوبة.') : say('Write the reason.', 'اكتب السبب.') } };
  if (!(await move(id, { state: to, staffNote: note || null }, me.user.id, { provider: w.p.name }))) return gone(lang);
  tell(w.p.organisationId, w.r.title); fresh(lang); return { ok: true, message: say('Saved. The provider can see it.', 'تم الحفظ، ويراه المزوّد.') };
}

export async function invoiceCourse(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireStaff(lang, ['finance']); const w = await get(id); if (!w || !openRequest.includes(w.r.state)) return gone(lang);
  const key = field(d, 'key', 40); const f = new FormData(); for (const [k, v] of Object.entries({ key, kind: field(d, 'kind', 10), currency: field(d, 'currency', 3), dueOn: field(d, 'dueOn', 10), text1: `Course accreditation: ${w.r.title}`.slice(0, 120), amount1: field(d, 'amount', 20) })) f.set(k, v);
  if (d.get('vat') === 'on') f.set('vat', 'on');
  const made = await makeInvoice(lang, w.p.id, null, f); const [bill] = isId(key) ? await db().select().from(invoices).where(and(eq(invoices.id, key), eq(invoices.providerId, w.p.id))) : [];
  if (!bill) return made?.errors ? { errors: { ...made.errors, ...(made.errors.amount1 && { amount: made.errors.amount1 }) }, message: made.errors.text1 ?? made.message } : made;
  await move(id, { state: 'invoiced', invoiceId: bill.id, staffNote: field(d, 'note', 2000) || null }, me.user.id, { provider: w.p.name, invoice: bill.number });
  tell(w.p.organisationId, w.r.title); fresh(lang); return { ok: true, message: say(`Invoice ${bill.number} is in the provider’s account.`, `الفاتورة ${bill.number} موجودة الآن في حساب المزوّد.`) };
}

/** Puts the course in the public register, so that its certificates can be issued. */
export async function activateCourse(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang); const w = await get(id); if (!w || !openRequest.includes(w.r.state)) return gone(lang);
  const title = field(d, 'title', 300), category = field(d, 'category', 60), hours = latin(field(d, 'hours', 10)), reference = cleanReference(field(d, 'reference', 60)), issuedOn = field(d, 'issuedOn', 10), expiresOn = field(d, 'expiresOn', 10), most = latin(field(d, 'certLimit', 7)); const errors: Record<string, string> = {};
  if (title.length < 3) errors.title = say('Enter the name of the course.', 'أدخل اسم الدورة.');
  if (!serviceBySlug(category)) errors.category = say('Choose a category.', 'اختر الفئة.');
  if (hours && badHours(hours)) errors.hours = say('Enter hours in quarters, such as 12 or 7.25.', 'أدخل الساعات بأرباع الساعة، مثل 12 أو 7.25.');
  if (!/^[A-Z0-9][A-Z0-9/._-]{3,59}$/.test(reference)) errors.reference = say('Use at least 4 characters: English letters, numbers and dashes, with no spaces.', 'استخدم 4 خانات على الأقل: أحرف إنجليزية وأرقام وشرطات من دون مسافات.');
  if (!isDay(issuedOn)) errors.issuedOn = say('Choose a date.', 'اختر التاريخ.'); if (!isDay(expiresOn) || expiresOn <= issuedOn) errors.expiresOn = say('This must be after the start date.', 'يجب أن يكون بعد تاريخ البداية.');
  if (most && !/^\d{1,6}$/.test(most)) errors.certLimit = say('Enter a whole number, or leave it empty.', 'أدخل عدداً صحيحاً أو اترك الخانة فارغة.');
  if (d.get('decided') !== 'on') errors.decided = say('Confirm that the course is approved.', 'أكّد أن الدورة تمت الموافقة عليها.');
  if (Object.keys(errors).length) return { errors, message: say('Some details need correcting.', 'بعض البيانات تحتاج إلى تصحيح.') };
  try {
    const done = await db().transaction(async (tx) => {
      const [p] = await tx.select().from(providers).where(eq(providers.id, w.p.id)).for('update'); const [r] = await tx.select().from(courseRequests).where(eq(courseRequests.id, id)).for('update'); if (!openRequest.includes(r.state)) return 'gone';
      if (p.courseLimit !== null && (await usedCourses(p, tx)) >= p.courseLimit) return 'limit';
      const [rec] = await tx.insert(accreditationRecords).values({ reference, providerId: p.id, title, category, cpdHours: hours || null, deliveryMode: r.deliveryMode, issuedOn, expiresOn, status: 'active', certLimit: most ? Number(most) : null }).returning();
      await tx.update(courseRequests).set({ state: 'active', recordId: rec.id, staffNote: field(d, 'note', 2000) || null, changedAt: new Date(), changedBy: me.user.id }).where(eq(courseRequests.id, id));
      await audit({ actorId: me.user.id, action: 'record.added', subjectId: rec.id, detail: { reference, status: 'active', provider: p.name } }, tx); await audit({ actorId: me.user.id, action: 'course_request.changed', subjectId: id, detail: { title, state: 'active', provider: p.name, reference } }, tx);
      if (['pending_payment', 'active'].includes(p.stage)) { await tx.update(providers).set(await accreditedValues(p, issuedOn, tx)).where(eq(providers.id, p.id)); await audit({ actorId: me.user.id, action: 'provider.status', subjectId: p.id, detail: { name: p.name, stage: 'accredited', from: p.stage } }, tx); return 'first'; }
      return 'ok';
    });
    if (done === 'gone') return gone(lang);
    if (done === 'limit') return { message: say(`This company has used all ${w.p.courseLimit} courses in its plan. Raise the number in its file first.`, `استخدمت هذه الشركة كل الدورات في اتفاقها وعددها ${w.p.courseLimit}. ارفع العدد من ملفها أولاً.`) };
    if (done === 'first') after(() => tellAccredited(w.p.organisationId)); else tell(w.p.organisationId, title);
  } catch (e) { if (((e as { cause?: { code?: string } }).cause?.code ?? (e as { code?: string }).code) === '23505') return { errors: { reference: say('Another course already has this reference.', 'هذا الرقم مستخدم لدورة أخرى.') } }; throw e; }
  fresh(lang); return { ok: true, message: say(`Active since ${today()}. The provider can issue its certificates.`, `الدورة مفعّلة، ويستطيع المزوّد إصدار شهاداتها.`) };
}
