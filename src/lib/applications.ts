import 'server-only';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { notFound, redirect } from 'next/navigation';
import { formFor, type ApplicationForm } from '@/content/application-forms';
import { db } from '@/db';
import { activities, applications, clarifications, evidenceData, evidenceFiles, memberships, settlements, users } from '@/db/schema';
import { requireClient } from './access';
import { audit } from './audit';
import type { Lang, T } from './i18n';
import { sendMail } from './mail';
import { scanFile, scanReady } from './scan';

export type Application = typeof applications.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type EvidenceFile = typeof evidenceFiles.$inferSelect;
export type Status = Application['status'];
export type Tx = Parameters<Parameters<ReturnType<typeof db>['transaction']>[0]>[0];

export const isId = (v: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);

/** Before sending, the set of activities can change. While items are missing, only the answers and files can. */
export const unsent = (s: Status) => s === 'draft' || s === 'awaiting_quote' || s === 'ready';
export const editable = (s: Status) => unsent(s) || s === 'needs_items';

type Role = typeof memberships.$inferSelect['role'];
export const mayEdit = (r: Role) => r === 'owner' || r === 'editor';
export const maySend = (r: Role) => r === 'owner';
export const maySeeEvidence = (r: Role) => r !== 'finance';

const x = (en: string, ar: string): T => ({ en, ar });
/** What each status is called, and what the client should do about it. */
export const statusText: Record<Status, { name: T; client: T }> = {
  draft: { name: x('Draft', 'مسودة'), client: x('Add your activities, then ask for a quotation.', 'أضف أنشطتك، ثم اطلب عرض السعر.') },
  awaiting_quote: { name: x('Waiting for quotation', 'بانتظار عرض السعر'), client: x('We are preparing your quotation and will contact you by email. You can keep filling in details and adding files.', 'نجهّز عرض السعر وسنتواصل معك بالبريد. يمكنك متابعة تعبئة البيانات ورفع الملفات.') },
  ready: { name: x('Ready to send', 'جاهز للإرسال'), client: x('The fee is settled. Send the application when every part is complete.', 'سُوّيت الرسوم. أرسل الطلب عندما تكتمل كل أجزائه.') },
  submitted: { name: x('Sent', 'مُرسل'), client: x('We have your application and are checking that nothing is missing.', 'استلمنا طلبك، ونتأكد من عدم وجود نواقص.') },
  needs_items: { name: x('Waiting for you', 'بانتظار ردك'), client: x('We need a few things from you. Answer each point, then send the application again.', 'نحتاج منك بعض الأمور. أجب عن كل نقطة، ثم أرسل الطلب مرة أخرى.') },
  complete: { name: x('Complete, waiting for assessment', 'مكتمل وبانتظار التقييم'), client: x('Nothing is missing. This is not a decision: assessment comes next, and someone else makes the decision.', 'لا توجد نواقص. هذا ليس قراراً: يأتي التقييم بعد ذلك، ويتخذ القرار شخص آخر.') },
  cancelled: { name: x('Cancelled', 'ملغى'), client: x('This application was cancelled.', 'أُلغي هذا الطلب.') },
};

/** The categories and how many of each. A settlement is only good for the exact scope it was recorded for. */
export const scopeOf = (list: { id: string; category: string }[]) => list.map((a) => `${a.category}:${a.id}`).sort().join(',');

export type Progress = { form: ApplicationForm; questions: string[]; evidence: string[]; done: number; total: number };
export function progress(activity: Activity, files: EvidenceFile[]): Progress {
  const form = formFor(activity.category, activity.formVersion);
  const answered = (key: string, kind: string) => { const v = activity.answers[key]?.trim(); return !!v && (kind !== 'hours' || (Number(v) > 0 && Number(v) <= 5000)); };
  const required = form.questions.filter((q) => !q.optional);
  const questions = required.filter((q) => !answered(q.key, q.kind)).map((q) => q.key);
  const evidence = form.evidence.filter((e) => !activity.reasons[e.key]?.trim() && !files.some((f) => f.activityId === activity.id && f.item === e.key && !f.removedAt && f.scan !== 'infected')).map((e) => e.key);
  const total = required.length + form.evidence.length;
  return { form, questions, evidence, done: total - questions.length - evidence.length, total };
}

type Reader = Pick<ReturnType<typeof db>, 'select'>;
export async function readApplication(id: string, from: Reader = db()) {
  const [application] = await from.select().from(applications).where(eq(applications.id, id));
  if (!application) return null;
  const list = await from.select().from(activities).where(and(eq(activities.applicationId, id), isNull(activities.removedAt))).orderBy(asc(activities.createdAt), asc(activities.id));
  const files = list.length ? await from.select().from(evidenceFiles).where(inArray(evidenceFiles.activityId, list.map((a) => a.id))).orderBy(asc(evidenceFiles.createdAt)) : [];
  const requests = await from.select().from(clarifications).where(eq(clarifications.applicationId, id)).orderBy(asc(clarifications.createdAt));
  const [settlement] = await from.select().from(settlements).where(and(eq(settlements.applicationId, id), isNull(settlements.voidedAt)));
  return { application, activities: list, files, requests, settlement };
}

/** An application of the signed-in client's own organisation. Anyone else's looks exactly like one that does not exist. */
export async function clientApplication(lang: Lang, id: string) {
  const me = await requireClient(lang);
  const found = isId(id) ? await readApplication(id) : null;
  if (found && found.application.organisationId === me.organisation.id) return { me, ...found };
  if (found) await audit({ actorId: me.user.id, action: 'access.refused', subjectId: id, detail: { area: 'application' } });
  notFound();
}

/**
 * Runs a change on one application of the client's organisation, one change at a time.
 * The role and the organisation come from the session, and the status is read again after the row is locked.
 */
export async function changeAsClient<R>(lang: Lang, id: string, may: (r: Role) => boolean, work: (tx: Tx, app: Application, me: Awaited<ReturnType<typeof requireClient>>) => Promise<R>): Promise<R | 'refused'> {
  const me = await requireClient(lang);
  if (!may(me.membership.role) || !isId(id)) {
    await audit({ actorId: me.user.id, action: 'access.refused', subjectId: id.slice(0, 60), detail: { area: 'application', role: me.membership.role } });
    return 'refused';
  }
  const result = await db().transaction(async (tx) => {
    const [app] = await tx.select().from(applications).where(and(eq(applications.id, id), eq(applications.organisationId, me.organisation.id))).for('update');
    return app ? work(tx, app, me) : ('refused' as const);
  });
  if (result === 'refused') await audit({ actorId: me.user.id, action: 'access.refused', subjectId: id, detail: { area: 'application' } });
  return result;
}

export async function setStatus(tx: Tx, app: Application, status: Status, actorId: string, more: Partial<typeof applications.$inferInsert> = {}, detail: Record<string, unknown> = {}) {
  await tx.update(applications).set({ status, updatedAt: new Date(), ...more }).where(eq(applications.id, app.id));
  await audit({ actorId, action: 'application.status', subjectId: app.id, detail: { application: app.number, from: app.status, to: status, ...detail } }, tx);
}

/** The people who may send for this client. Mail trouble never undoes a change that is already saved. */
export async function tellOwners(app: { id: string; organisationId: string }, template: 'appReady' | 'appReceived' | 'appItems' | 'appComplete') {
  const owners = await db().select({ email: users.email, name: users.name, language: users.language }).from(memberships).innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.organisationId, app.organisationId), eq(memberships.role, 'owner'), isNull(memberships.revokedAt), isNull(users.disabledAt)));
  for (const o of owners) await sendMail(template, o, `/account/applications/${app.id}`);
}

/** Checks files that were stored while the checking service was away. An infected file's contents are deleted at once. */
export async function checkWaitingFiles(ids: string[]) {
  if (!ids.length || !scanReady()) return;
  const waiting = await db().select({ id: evidenceFiles.id }).from(evidenceFiles).where(and(inArray(evidenceFiles.id, ids), eq(evidenceFiles.scan, 'pending')));
  for (const { id } of waiting) {
    const [row] = await db().select({ data: evidenceData.data }).from(evidenceData).where(eq(evidenceData.fileId, id));
    const scan = row ? await scanFile(row.data) : 'pending';
    if (scan === 'pending') continue;
    await db().transaction(async (tx) => {
      await tx.update(evidenceFiles).set({ scan }).where(eq(evidenceFiles.id, id));
      if (scan === 'infected') { await tx.delete(evidenceData).where(eq(evidenceData.fileId, id)); await audit({ action: 'evidence.infected', subjectId: id }, tx); }
    });
  }
}

export const openRequests = <R extends { sentAt: Date | null; settledAt: Date | null }>(list: R[]) => list.filter((r) => r.sentAt && !r.settledAt);
export const goTo = (lang: Lang, id: string, query = '') => redirect(`/${lang}/account/applications/${id}${query}`);
