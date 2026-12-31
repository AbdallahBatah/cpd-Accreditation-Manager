'use server';

import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { db } from '@/db';
import { activities, applications, clarifications, settlements } from '@/db/schema';
import { requireStaff, type StaffRole } from '@/lib/access';
import { checkWaitingFiles, isId, openRequests, progress, readApplication, scopeOf, setStatus, tellOwners, type Application, type Tx } from '@/lib/applications';
import { audit } from '@/lib/audit';
import { field, words, type FormState } from '@/lib/form';
import { asLang, type Lang } from '@/lib/i18n';
import { scanReady } from '@/lib/scan';

async function change<R>(lang: Lang, id: string, need: StaffRole, work: (tx: Tx, app: Application, actor: string) => Promise<R>) {
  const me = await requireStaff(lang, [need]);
  if (!isId(id)) return 'moved' as const;
  const r = await db().transaction(async (tx) => {
    const [app] = await tx.select().from(applications).where(eq(applications.id, id)).for('update');
    return app ? work(tx, app, me.user.id) : ('moved' as const);
  });
  revalidatePath(`/${lang}/staff/applications/${id}`);
  return r;
}
const moved = (lang: Lang): FormState => ({ message: words(lang)('Nothing was changed: the application has moved on. Reload the page.', 'لم يتغير شيء: تغيّرت حالة الطلب. حدّث الصفحة.') });
const saved = (lang: Lang): FormState => ({ ok: true, message: words(lang)('Saved.', 'تم الحفظ.') });

/** Finance only. `scope` is the set of activities finance was looking at, so a change made meanwhile is caught. */
export async function settle(langIn: string, id: string, scope: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const note = field(d, 'note', 500);
  if (note.length < 5) return { errors: { note: say('Write the invoice or receipt number, and how it was settled.', 'اكتب رقم الفاتورة أو الإيصال وطريقة التسوية.') } };
  const r = await change(lang, id, 'finance', async (tx, app, actor) => {
    const list = await tx.select().from(activities).where(and(eq(activities.applicationId, id), isNull(activities.removedAt)));
    if (app.status !== 'awaiting_quote' || !list.length || scopeOf(list) !== scope) return 'moved' as const;
    await tx.insert(settlements).values({ applicationId: id, scope, note, recordedBy: actor });
    await setStatus(tx, app, 'ready', actor, {}, { activities: list.length });
    return app;
  });
  if (r === 'moved') return moved(lang);
  after(() => tellOwners(r, 'appReady'));
  return saved(lang);
}

export async function undoSettlement(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn);
  const why = field(d, 'why', 500);
  if (why.length < 5) return { errors: { why: words(lang)('Write the reason.', 'اكتب السبب.') } };
  const r = await change(lang, id, 'finance', async (tx, app, actor) => {
    if (app.status !== 'ready') return 'moved' as const;
    await tx.update(settlements).set({ voidedAt: new Date() }).where(and(eq(settlements.applicationId, id), isNull(settlements.voidedAt)));
    await setStatus(tx, app, 'awaiting_quote', actor, {}, { reason: why });
  });
  return r === 'moved' ? moved(lang) : saved(lang);
}

export async function addRequest(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const request = field(d, 'request', 2000); const about = field(d, 'about');
  if (request.length < 10) return { errors: { request: say('Say exactly what is missing and what would settle it.', 'حدد ما ينقص بالضبط وما المطلوب لاستكماله.') } };
  const r = await change(lang, id, 'administration', async (tx, app, actor) => {
    if (app.status !== 'submitted') return 'moved' as const;
    const [a] = isId(about) ? await tx.select({ id: activities.id }).from(activities).where(and(eq(activities.id, about), eq(activities.applicationId, id), isNull(activities.removedAt))) : [];
    if (about && !a) return 'moved' as const;
    await tx.insert(clarifications).values({ applicationId: id, activityId: a?.id ?? null, request, requestedBy: actor });
  });
  return r === 'moved' ? moved(lang) : saved(lang);
}

/** Removes a point that was never sent, or marks a sent one as settled. */
export async function closeRequest(langIn: string, id: string, requestId: string, _: FormState): Promise<FormState> {
  const lang = asLang(langIn);
  const r = await change(lang, id, 'administration', async (tx, app, actor) => {
    if (app.status !== 'submitted' || !isId(requestId)) return 'moved' as const;
    const mine = and(eq(clarifications.id, requestId), eq(clarifications.applicationId, id));
    const unsentGone = await tx.delete(clarifications).where(and(mine, isNull(clarifications.sentAt))).returning({ id: clarifications.id });
    if (unsentGone.length) return;
    const done = await tx.update(clarifications).set({ settledAt: new Date() }).where(and(mine, isNotNull(clarifications.repliedAt), isNull(clarifications.settledAt))).returning({ id: clarifications.id });
    if (!done.length) return 'moved' as const;
    await audit({ actorId: actor, action: 'application.point_settled', subjectId: requestId, detail: { application: app.number } }, tx);
  });
  return r === 'moved' ? moved(lang) : { ok: true };
}

export async function sendRequests(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const dueOn = field(d, 'dueOn');
  const day = /^\d{4}-\d{2}-\d{2}$/.test(dueOn) ? Date.parse(dueOn) : NaN;
  if (Number.isNaN(day) || day <= Date.now()) return { errors: { dueOn: say('Choose a date after today.', 'اختر تاريخاً بعد اليوم.') } };
  const r = await change(lang, id, 'administration', async (tx, app, actor) => {
    if (app.status !== 'submitted') return 'moved' as const;
    const sent = await tx.update(clarifications).set({ sentAt: new Date(), dueOn }).where(and(eq(clarifications.applicationId, id), isNull(clarifications.sentAt))).returning({ id: clarifications.id });
    if (!sent.length) return 'none' as const;
    await setStatus(tx, app, 'needs_items', actor, {}, { points: sent.length, dueOn });
    return app;
  });
  if (r === 'moved') return moved(lang);
  if (r === 'none') return { message: say('Add at least one point first.', 'أضف نقطة واحدة على الأقل أولاً.') };
  after(() => tellOwners(r, 'appItems'));
  return { ok: true, message: say('Sent to the client.', 'أُرسلت إلى العميل.') };
}

/** "Complete" means that nothing is missing. It says nothing about quality and grants nothing. */
export async function markComplete(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  if (d.get('checked') !== 'on') return { errors: { checked: say('Tick the box to confirm.', 'ضع علامة للتأكيد.') } };
  const r = await change(lang, id, 'administration', async (tx, app, actor) => {
    if (app.status !== 'submitted') return 'moved' as const;
    const all = await readApplication(id, tx);
    if (!all) return 'moved' as const;
    if (all.requests.some((q) => !q.sentAt) || openRequests(all.requests).length) return 'open' as const;
    if (all.activities.some((a) => { const p = progress(a, all.files); return p.questions.length + p.evidence.length > 0; })) return 'missing' as const;
    if (all.files.some((f) => !f.removedAt && f.scan === 'pending')) return 'unchecked' as const;
    await setStatus(tx, app, 'complete', actor, { completedAt: new Date() });
    return app;
  });
  if (r === 'moved') return moved(lang);
  if (r === 'open') return { message: say('Some points are still open. Settle or send them first.', 'ما زالت هناك نقاط مفتوحة. أغلقها أو أرسلها أولاً.') };
  if (r === 'missing') return { message: say('A required answer or file is missing.', 'توجد إجابة أو ملف مطلوب ناقص.') };
  if (r === 'unchecked') return { message: say('Some files have not passed the safety check yet.', 'لم تجتز بعض الملفات فحص السلامة بعد.') };
  after(() => tellOwners(r, 'appComplete'));
  return saved(lang);
}

export async function cancelByStaff(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn);
  const why = field(d, 'why', 500);
  if (why.length < 5) return { errors: { why: words(lang)('Write the reason. The client will see it.', 'اكتب السبب. سيراه العميل.') } };
  const r = await change(lang, id, 'administration', async (tx, app, actor) => {
    if (app.status === 'complete' || app.status === 'cancelled') return 'moved' as const;
    await setStatus(tx, app, 'cancelled', actor, { cancelReason: why }, { reason: why });
  });
  return r === 'moved' ? moved(lang) : saved(lang);
}

export async function checkFiles(langIn: string, id: string, _: FormState): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  await requireStaff(lang, ['administration']);
  if (!scanReady()) return { message: say('The file checking service is not connected yet.', 'خدمة فحص الملفات غير متصلة بعد.') };
  const all = isId(id) ? await readApplication(id) : null;
  if (!all) return moved(lang);
  await checkWaitingFiles(all.files.filter((f) => !f.removedAt).map((f) => f.id));
  revalidatePath(`/${lang}/staff/applications/${id}`);
  return { ok: true, message: say('Check finished.', 'انتهى الفحص.') };
}
