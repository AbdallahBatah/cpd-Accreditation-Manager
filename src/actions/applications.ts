'use server';

import { and, count, eq, isNull, max } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { declaration, formFor, latestForm, openCategories } from '@/content/application-forms';
import { db } from '@/db';
import { activities, applications, clarifications, evidenceFiles, settlements, submissions } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { tellStaff } from '@/lib/mail';
import { changeAsClient, editable, goTo, isId, mayEdit, maySend, openRequests, progress, readApplication, scopeOf, setStatus, tellOwners, unsent, type Application, type Tx } from '@/lib/applications';
import { audit } from '@/lib/audit';
import { field, words, type FormState } from '@/lib/form';
import { asLang, type Lang } from '@/lib/i18n';

const MAX_ACTIVITIES = 100;
const refused = (lang: Lang): FormState => ({ message: words(lang)('Your access does not allow this change.', 'صلاحيتك لا تسمح بهذا التغيير.') });
const locked = (lang: Lang): FormState => ({ message: words(lang)('This application can no longer be changed here. Reload the page to see where it stands.', 'لم يعد من الممكن تعديل هذا الطلب من هنا. حدّث الصفحة لمعرفة حالته.') });
const fresh = (lang: Lang, id: string) => revalidatePath(`/${lang}/account/applications/${id}`, 'layout');
const digits = (v: string) => v.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace('٫', '.');

export async function startApplication(langIn: string): Promise<void> {
  const lang = asLang(langIn);
  const me = await requireClient(lang);
  if (!mayEdit(me.membership.role)) { await audit({ actorId: me.user.id, action: 'access.refused', detail: { area: 'application' } }); redirect(`/${lang}/account/applications`); }
  // One unsent application at a time. A double click lands on the same draft.
  const [made] = await db().insert(applications).values({ organisationId: me.organisation.id, createdBy: me.user.id }).onConflictDoNothing().returning();
  if (made) await audit({ actorId: me.user.id, action: 'application.started', subjectId: made.id, detail: { application: made.number } });
  const list = made ? [made] : await db().select().from(applications).where(eq(applications.organisationId, me.organisation.id));
  const open = list.find((a) => unsent(a.status));
  redirect(`/${lang}/account/applications${open ? `/${open.id}` : ''}`);
}

/** After the set of activities changes, an earlier quotation or settlement no longer fits. */
async function scopeChanged(tx: Tx, app: Application, actorId: string) {
  if (app.status === 'draft') return;
  const [left] = await tx.select({ n: count() }).from(activities).where(and(eq(activities.applicationId, app.id), isNull(activities.removedAt)));
  await tx.update(settlements).set({ voidedAt: new Date() }).where(and(eq(settlements.applicationId, app.id), isNull(settlements.voidedAt)));
  const next = left.n ? 'awaiting_quote' : 'draft';
  if (next !== app.status) await setStatus(tx, app, next, actorId, {}, { reason: 'activities changed' });
}

const same = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

export async function addActivity(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const category = field(d, 'category'); const title = field(d, 'title', 200); const form = latestForm(category);
  const errors: Record<string, string> = {};
  if (!openCategories.includes(category) || !form) errors.category = say('Choose a category.', 'اختر الفئة.');
  if (title.length < 3) errors.title = say('Enter the full title of the activity.', 'أدخل العنوان الكامل للنشاط.');
  if (!form || Object.keys(errors).length) return { errors };
  const r = await changeAsClient(lang, id, mayEdit, async (tx, app, me) => {
    if (!unsent(app.status)) return 'locked' as const;
    const list = await tx.select().from(activities).where(and(eq(activities.applicationId, id), isNull(activities.removedAt)));
    if (list.length >= MAX_ACTIVITIES) return 'many' as const;
    if (list.some((a) => a.category === category && same(a.title, title))) return 'double' as const;
    const [made] = await tx.insert(activities).values({ applicationId: id, category, title, formVersion: form.version }).returning();
    await audit({ actorId: me.user.id, action: 'activity.added', subjectId: made.id, detail: { application: app.number, category } }, tx);
    await scopeChanged(tx, app, me.user.id);
    return made;
  });
  if (r === 'refused') return refused(lang);
  if (r === 'locked') return locked(lang);
  if (r === 'many') return { message: say(`An application can hold up to ${MAX_ACTIVITIES} activities. Contact us about a larger group.`, `يتسع الطلب لما يصل إلى ${MAX_ACTIVITIES} نشاط. تواصل معنا إذا كان لديك عدد أكبر.`) };
  if (r === 'double') return { errors: { title: say('This activity is already in the application.', 'هذا النشاط موجود في الطلب.') } };
  fresh(lang, id);
  return goTo(lang, id, `/activities/${r.id}`);
}

export async function removeActivity(langIn: string, id: string, activityId: string, _: FormState): Promise<FormState> {
  const lang = asLang(langIn);
  const r = await changeAsClient(lang, id, mayEdit, async (tx, app, me) => {
    if (!unsent(app.status)) return 'locked' as const;
    if (!isId(activityId)) return 'refused' as const;
    const [gone] = await tx.update(activities).set({ removedAt: new Date() }).where(and(eq(activities.id, activityId), eq(activities.applicationId, id), isNull(activities.removedAt))).returning();
    if (!gone) return 'same' as const;
    await audit({ actorId: me.user.id, action: 'activity.removed', subjectId: activityId, detail: { application: app.number } }, tx);
    await scopeChanged(tx, app, me.user.id);
  });
  if (r === 'refused') return refused(lang);
  if (r === 'locked') return locked(lang);
  fresh(lang, id);
  return goTo(lang, id);
}

/** Saves whatever has been typed so far. Unfinished answers are fine until the application is sent. */
export async function saveActivity(langIn: string, id: string, activityId: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const title = field(d, 'title', 200);
  const errors: Record<string, string> = {};
  const r = await changeAsClient(lang, id, mayEdit, async (tx, app, me) => {
    if (!editable(app.status)) return 'locked' as const;
    const list = await tx.select().from(activities).where(and(eq(activities.applicationId, id), isNull(activities.removedAt)));
    const activity = list.find((a) => a.id === activityId);
    if (!activity) return 'refused' as const;
    const answers = { ...activity.answers };
    for (const q of formFor(activity.category, activity.formVersion).questions) {
      if (!d.has(q.key)) continue;
      let v = field(d, q.key, q.kind === 'area' ? 4000 : 300);
      if (q.kind === 'hours') { v = digits(v); if (v && !(Number(v) > 0 && Number(v) <= 5000)) { errors[q.key] = say('Enter the hours as a number, such as 12 or 7.5.', 'أدخل الساعات كرقم، مثل 12 أو 7.5.'); continue; } }
      if (q.kind === 'date' && v && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)))) { errors[q.key] = say('Enter a full date.', 'أدخل تاريخاً كاملاً.'); continue; }
      if (q.kind === 'choice' && v && !q.options?.some((o) => o.value === v)) continue;
      answers[q.key] = v;
    }
    if (title.length < 3) errors.title = say('Enter the full title of the activity.', 'أدخل العنوان الكامل للنشاط.');
    else if (list.some((a) => a.id !== activityId && a.category === activity.category && same(a.title, title))) errors.title = say('Another activity in this application has this title.', 'يوجد نشاط آخر بهذا العنوان في الطلب.');
    const changed = Object.keys(answers).filter((k) => answers[k] !== (activity.answers[k] ?? ''));
    const renamed = !errors.title && title !== activity.title;
    if (!changed.length && !renamed) return;
    await tx.update(activities).set({ answers, ...(renamed ? { title } : {}), updatedAt: new Date() }).where(eq(activities.id, activityId));
    await tx.update(applications).set({ updatedAt: new Date() }).where(eq(applications.id, id));
    // While we are waiting for corrections, every change to what was already sent is recorded.
    if (app.status === 'needs_items') await audit({ actorId: me.user.id, action: 'activity.corrected', subjectId: activityId, detail: { application: app.number, fields: [...changed, ...(renamed ? ['title'] : [])] } }, tx);
  });
  if (r === 'refused') return refused(lang);
  if (r === 'locked') return locked(lang);
  fresh(lang, id);
  if (Object.keys(errors).length) return { errors, message: say('Everything else is saved. Please correct the marked answers.', 'حُفظ كل شيء آخر. يرجى تصحيح الإجابات المحددة.') };
  return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}

export async function saveReason(langIn: string, id: string, activityId: string, item: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const reason = field(d, `reason-${item}`, 1000);
  if (reason && reason.length < 5) return { errors: { [`reason-${item}`]: say('Explain in a few words.', 'اشرح ذلك في بضع كلمات.') } };
  const r = await changeAsClient(lang, id, mayEdit, async (tx, app) => {
    if (!editable(app.status)) return 'locked' as const;
    const [activity] = isId(activityId) ? await tx.select().from(activities).where(and(eq(activities.id, activityId), eq(activities.applicationId, id), isNull(activities.removedAt))) : [];
    if (!activity || !formFor(activity.category, activity.formVersion).evidence.some((e) => e.key === item)) return 'refused' as const;
    const { [item]: _old, ...rest } = activity.reasons;
    await tx.update(activities).set({ reasons: reason ? { ...rest, [item]: reason } : rest, updatedAt: new Date() }).where(eq(activities.id, activityId));
  });
  if (r === 'refused') return refused(lang);
  if (r === 'locked') return locked(lang);
  fresh(lang, id);
  return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}

export async function removeFile(langIn: string, id: string, fileId: string, _: FormState): Promise<FormState> {
  const lang = asLang(langIn);
  const r = await changeAsClient(lang, id, mayEdit, async (tx, app, me) => {
    if (!editable(app.status)) return 'locked' as const;
    const [f] = isId(fileId) ? await tx.select({ id: evidenceFiles.id }).from(evidenceFiles).innerJoin(activities, eq(activities.id, evidenceFiles.activityId)).where(and(eq(evidenceFiles.id, fileId), eq(activities.applicationId, id))) : [];
    if (!f) return 'refused' as const;
    // The file is only taken off the list. What was already sent must stay available.
    await tx.update(evidenceFiles).set({ removedAt: new Date() }).where(and(eq(evidenceFiles.id, fileId), isNull(evidenceFiles.removedAt)));
    await audit({ actorId: me.user.id, action: 'evidence.removed', subjectId: fileId, detail: { application: app.number } }, tx);
  });
  if (r === 'refused') return refused(lang);
  if (r === 'locked') return locked(lang);
  fresh(lang, id);
  return { ok: true };
}

export async function askForQuote(langIn: string, id: string, _: FormState): Promise<FormState> {
  const lang = asLang(langIn);
  const r = await changeAsClient(lang, id, maySend, async (tx, app, me) => {
    if (app.status === 'awaiting_quote') return 'already' as const;
    if (app.status !== 'draft') return 'locked' as const;
    const [n] = await tx.select({ n: count() }).from(activities).where(and(eq(activities.applicationId, id), isNull(activities.removedAt)));
    if (!n.n) return 'none' as const;
    await setStatus(tx, app, 'awaiting_quote', me.user.id, {}, { activities: n.n });
  });
  if (r === 'refused') return refused(lang);
  if (r === 'locked') return locked(lang);
  if (r === 'none') return { message: words(lang)('Add at least one activity first.', 'أضف نشاطاً واحداً على الأقل أولاً.') };
  if (r !== 'already') after(() => tellStaff('staffQuote', ['sales', 'finance'], `/staff/applications/${id}`));
  fresh(lang, id);
  return goTo(lang, id, '?done=quote');
}

export async function cancelApplication(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn);
  if (d.get('sure') !== 'on') return { errors: { sure: words(lang)('Tick the box to confirm.', 'ضع علامة للتأكيد.') } };
  const r = await changeAsClient(lang, id, maySend, async (tx, app, me) => {
    if (!unsent(app.status)) return 'locked' as const;
    await setStatus(tx, app, 'cancelled', me.user.id, { cancelReason: 'client' });
  });
  if (r === 'refused') return refused(lang);
  if (r === 'locked') return locked(lang);
  fresh(lang, id);
  redirect(`/${lang}/account/applications?done=cancelled`);
}

export async function replyToRequest(langIn: string, id: string, requestId: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const reply = field(d, `reply-${requestId}`, 3000);
  if (reply.length < 2) return { errors: { [`reply-${requestId}`]: say('Write a short answer. If you added a file, say which one.', 'اكتب رداً قصيراً. إذا أضفت ملفاً، فاذكر اسمه.') } };
  const r = await changeAsClient(lang, id, mayEdit, async (tx, app, me) => {
    if (app.status !== 'needs_items') return 'locked' as const;
    if (!isId(requestId)) return 'refused' as const;
    const list = openRequests(await tx.select().from(clarifications).where(and(eq(clarifications.id, requestId), eq(clarifications.applicationId, id))));
    if (!list.length) return 'refused' as const;
    await tx.update(clarifications).set({ reply, repliedBy: me.user.id, repliedAt: new Date() }).where(eq(clarifications.id, requestId));
    await audit({ actorId: me.user.id, action: 'application.replied', subjectId: requestId, detail: { application: app.number } }, tx);
  });
  if (r === 'refused') return refused(lang);
  if (r === 'locked') return locked(lang);
  fresh(lang, id);
  return { ok: true, message: say('Saved. We will see it when you send the application again.', 'تم الحفظ. سنطّلع عليه عندما ترسل الطلب مرة أخرى.') };
}

/** Sends the application, or sends it again with corrections. Sending twice by accident stores one copy. */
export async function sendApplication(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  if (d.get('declaration') !== 'on') return { errors: { declaration: say('Read the statement and tick the box.', 'اقرأ الإقرار وضع علامة في المربع.') } };
  const r = await changeAsClient(lang, id, maySend, async (tx, app, me) => {
    if (app.status === 'submitted') return 'already' as const;
    if (app.status !== 'ready' && app.status !== 'needs_items') return 'locked' as const;
    const all = await readApplication(id, tx);
    if (!all?.activities.length) return 'incomplete' as const;
    if (!all.settlement || all.settlement.scope !== scopeOf(all.activities)) return 'unsettled' as const;
    if (all.activities.some((a) => { const p = progress(a, all.files); return p.questions.length + p.evidence.length > 0; })) return 'incomplete' as const;
    const requests = openRequests(all.requests);
    if (requests.some((q) => !q.repliedAt)) return 'unanswered' as const;
    const [last] = await tx.select({ n: max(submissions.revision) }).from(submissions).where(eq(submissions.applicationId, id));
    const revision = (last.n ?? 0) + 1;
    const o = me.organisation;
    await tx.insert(submissions).values({
      applicationId: id, revision, submittedBy: me.user.id,
      snapshot: {
        organisation: { id: o.id, kind: o.kind, legalName: o.legalName, country: o.country, registrationNumber: o.registrationNumber, linkedin: o.linkedin, address: o.address, website: o.website },
        sender: { id: me.user.id, name: me.user.name, jobTitle: me.membership.jobTitle }, language: lang,
        declaration: { version: declaration.version, text: declaration.text[lang] },
        activities: all.activities.map((a) => ({
          id: a.id, category: a.category, title: a.title, form: a.formVersion, answers: a.answers, reasons: a.reasons,
          files: all.files.filter((f) => f.activityId === a.id && !f.removedAt && f.scan !== 'infected').map((f) => ({ id: f.id, item: f.item, name: f.name, size: f.size, sha256: f.sha256 })),
        })),
        replies: requests.map((q) => ({ request: q.request, reply: q.reply })),
      },
    });
    await setStatus(tx, app, 'submitted', me.user.id, { submittedAt: new Date() }, { revision });
    return app;
  });
  if (r === 'refused') return refused(lang);
  if (r === 'locked') return locked(lang);
  if (r === 'unsettled') return { message: say('The fee is not settled for this set of activities yet.', 'لم تُسوَّ الرسوم بعد لهذه المجموعة من الأنشطة.') };
  if (r === 'incomplete') return { message: say('Some parts are still missing. Complete them, then send.', 'ما زالت بعض الأجزاء ناقصة. أكملها ثم أرسل الطلب.') };
  if (r === 'unanswered') return { message: say('Answer each point we asked about before sending again.', 'أجب عن كل نقطة طلبناها قبل الإرسال مرة أخرى.') };
  if (r !== 'already') after(async () => { await tellOwners(r, 'appReceived'); await tellStaff('staffApplication', ['administration'], `/staff/applications/${r.id}`); });
  fresh(lang, id);
  return goTo(lang, id, '?done=sent');
}
