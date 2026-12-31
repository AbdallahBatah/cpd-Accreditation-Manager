import 'server-only';
import { and, eq, gte, isNotNull, isNull, lt, sql, type SQL } from 'drizzle-orm';
import { isDay } from '@/components/Filters';
import { db } from '@/db';
import { auditEvents, certificateBatches, contactLog, enquiries, messages, payments, providers, tasks } from '@/db/schema';
import type { Asked } from './filters';
import type { T } from './i18n';
import { staffList } from './owners';
import { one } from './page';
import { addDays, today } from './providers';

const x = (en: string, ar: string): T => ({ en, ar });
const columns = [
  { key: 'companies', label: x('Companies now', 'الشركات الآن') }, { key: 'leads', label: x('Open leads now', 'المحتملون الآن') }, { key: 'won', label: x('Deals closed', 'صفقات تمت') }, { key: 'lost', label: x('Deals lost', 'صفقات خُسرت') },
  { key: 'calls', label: x('Calls and meetings', 'اتصالات واجتماعات') }, { key: 'notes', label: x('Notes and messages logged', 'ملاحظات ومراسلات مسجلة') }, { key: 'messages', label: x('Messages sent', 'رسائل مرسلة') }, { key: 'done', label: x('Tasks finished', 'مهام أُنجزت') }, { key: 'onTime', label: x('Finished on time', 'أُنجزت بموعدها') }, { key: 'late', label: x('Tasks overdue now', 'مهام متأخرة الآن') },
  { key: 'applications', label: x('Application steps', 'خطوات الطلبات') }, { key: 'certificates', label: x('Certificate batches', 'دفعات الشهادات') }, { key: 'payments', label: x('Payments recorded', 'دفعات مسجلة') },
];
export type PerformanceKey = string;
/** What each member of staff did between two dates, and what is on their desk now. */
export async function performance(s: Asked) {
  const now = today(); const to = isDay(one(s.to)) || now; let from = isDay(one(s.from)) || `${to.slice(0, 7)}-01`; if (from > to) from = to; const a = new Date(`${from}T00:00:00Z`), b = new Date(`${addDays(to, 1)}T00:00:00Z`);
  const n = sql<number>`count(*)::int`, when = (c: SQL) => sql<number>`(count(*) filter (where ${c}))::int`;
  const [people, companies, leads, deals, logs, chats, done, late, steps, batches, paid] = await Promise.all([staffList(),
    db().select({ id: providers.ownerId, n }).from(providers).where(isNotNull(providers.ownerId)).groupBy(providers.ownerId),
    db().select({ id: enquiries.ownerId, n }).from(enquiries).where(and(isNotNull(enquiries.ownerId), sql`${enquiries.stage} not in ('won', 'lost')`, sql`${enquiries.status} <> 'closed'`, sql`${enquiries.kind} in ('quotation', 'question', 'renewal')`)).groupBy(enquiries.ownerId),
    db().select({ id: enquiries.ownerId, won: when(sql`${enquiries.stage} = 'won'`), lost: when(sql`${enquiries.stage} = 'lost'`) }).from(enquiries).where(and(gte(enquiries.stageAt, a), lt(enquiries.stageAt, b))).groupBy(enquiries.ownerId),
    db().select({ id: contactLog.authorId, calls: when(sql`${contactLog.kind} in ('call', 'meeting')`), notes: when(sql`${contactLog.kind} not in ('call', 'meeting')`) }).from(contactLog).where(and(gte(contactLog.createdAt, a), lt(contactLog.createdAt, b))).groupBy(contactLog.authorId),
    db().select({ id: messages.authorId, n }).from(messages).where(and(eq(messages.fromStaff, true), sql`${messages.kind} <> 'internal'`, gte(messages.createdAt, a), lt(messages.createdAt, b))).groupBy(messages.authorId),
    db().select({ id: tasks.doneBy, n, on: when(sql`(${tasks.doneAt} at time zone 'Europe/London')::date <= ${tasks.dueOn}`) }).from(tasks).where(and(gte(tasks.doneAt, a), lt(tasks.doneAt, b))).groupBy(tasks.doneBy),
    db().select({ id: tasks.assigneeId, n }).from(tasks).where(and(isNull(tasks.doneAt), lt(tasks.dueOn, now))).groupBy(tasks.assigneeId),
    db().select({ id: auditEvents.actorId, n }).from(auditEvents).where(and(eq(auditEvents.action, 'application.status'), gte(auditEvents.createdAt, a), lt(auditEvents.createdAt, b))).groupBy(auditEvents.actorId),
    db().select({ id: certificateBatches.issuedBy, n }).from(certificateBatches).where(and(gte(certificateBatches.createdAt, a), lt(certificateBatches.createdAt, b))).groupBy(certificateBatches.issuedBy),
    db().select({ id: payments.recordedBy, n }).from(payments).where(and(isNull(payments.voidedAt), gte(payments.createdAt, a), lt(payments.createdAt, b))).groupBy(payments.recordedBy)]);
  const of = <R extends { id: string | null }>(list: R[], id: string) => list.find((r) => r.id === id);
  const rows = people.map((p) => ({ id: p.id, name: p.name, able: p.able, v: { companies: of(companies, p.id)?.n ?? 0, leads: of(leads, p.id)?.n ?? 0, won: of(deals, p.id)?.won ?? 0, lost: of(deals, p.id)?.lost ?? 0, calls: of(logs, p.id)?.calls ?? 0, notes: of(logs, p.id)?.notes ?? 0, messages: of(chats, p.id)?.n ?? 0, done: of(done, p.id)?.n ?? 0, onTime: of(done, p.id)?.on ?? 0, late: of(late, p.id)?.n ?? 0, applications: of(steps, p.id)?.n ?? 0, certificates: of(batches, p.id)?.n ?? 0, payments: of(paid, p.id)?.n ?? 0 } as Record<string, number> })).filter((r) => r.able || Object.values(r.v).some(Boolean));
  return { f: { from, to }, columns, rows };
}
