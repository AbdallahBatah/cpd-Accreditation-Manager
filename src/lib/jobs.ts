import 'server-only';
import { and, asc, eq, inArray, isNotNull, isNull, lte, sql } from 'drizzle-orm';
import { after } from 'next/server';
import { db } from '@/db';
import { certificates, instalments, invoices, memberships, providers, reminders, siteSettings, tasks, users } from '@/db/schema';
import { certificateKey } from './learners';
import { mailReady, sendMail } from './mail';
import { invoiceState, money, paidOf, pence, planOf } from './money';
import { addDays, today } from './providers';
import { rules } from './rules';

type Person = { email: string; name: string; language: string };
const MOST = 40;
const gap = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const showDay = (d: string, lang: string) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn-ca-gregory' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));

/** The people of a company's account who should hear about this. Empty when it has no account in use. */
export async function peopleOf(organisationId: string | null, roles: ('owner' | 'finance' | 'editor' | 'reader')[]): Promise<Person[]> {
  if (!organisationId) return [];
  return db().select({ email: users.email, name: users.name, language: users.language }).from(memberships).innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.organisationId, organisationId), isNull(memberships.revokedAt), inArray(memberships.role, roles), eq(users.emailVerified, true), isNull(users.disabledAt)));
}

/** Sends once for each key. A message that could not be sent is tried again on the next run. */
async function once(key: string, send: () => Promise<boolean>) {
  const [mine] = await db().insert(reminders).values({ key }).onConflictDoNothing().returning();
  if (!mine) return false;
  if (await send().catch(() => false)) return true;
  await db().delete(reminders).where(eq(reminders.key, key));
  return false;
}
const toAll = async (people: Person[], send: (p: Person) => Promise<boolean>) => { let any = false; for (const p of people) any = (await send(p)) || any; return any; };

async function renewals(days: number[]) {
  if (!days.length) return 0;
  const now = today(); let sent = 0;
  const list = await db().select().from(providers).where(and(eq(providers.stage, 'accredited'), eq(providers.active, true), isNotNull(providers.accreditedUntil), lte(providers.accreditedUntil, addDays(now, days.at(-1)!))));
  for (const p of list) {
    if (sent >= MOST) break;
    const until = p.accreditedUntil!, left = gap(now, until);
    // The nearest reminder that is due. One missed while the site was quiet is not sent late on top of the next.
    const step = left < 0 ? (left >= -30 ? 0 : null) : days.find((d) => d >= left) ?? null;
    if (step === null) continue;
    const people = await peopleOf(p.organisationId, ['owner']); const to = people.length ? people : p.email ? [{ email: p.email, name: p.contactName ?? p.name, language: 'en' }] : [];
    if (!to.length) continue;
    if (await once(`renew:${p.id}:${until}:${step}`, () => toAll(to, (x) => sendMail(left < 0 ? 'renewEnded' : 'renewSoon', x, people.length ? '/account' : '/contact?type=renewal', [`${p.name}: ${showDay(until, x.language)}`])))) sent++;
  }
  return sent;
}

async function bills(soon: number[], late: number[]) {
  if (!soon.length && !late.length) return 0;
  const now = today(); let sent = 0;
  const rows = await db().select({ i: invoices, paid: paidOf, p: providers }).from(invoices).innerJoin(providers, eq(providers.id, invoices.providerId))
    .where(and(eq(invoices.kind, 'final'), isNull(invoices.cancelledAt), sql`${paidOf} < ${invoices.total}`)).orderBy(asc(invoices.dueOn));
  const parts = rows.length ? await db().select().from(instalments).where(inArray(instalments.invoiceId, rows.map((r) => r.i.id))) : [];
  for (const { i, paid, p } of rows) {
    if (sent >= MOST) break;
    const got = pence(paid); const plan = planOf(parts.filter((x) => x.invoiceId === i.id), got); const open = plan.filter((x) => x.state !== 'paid');
    if (invoiceState(i, got) === 'paid') continue;
    const next = plan.length ? open[0] && { dueOn: open[0].dueOn, left: open[0].need - open[0].got } : i.dueOn ? { dueOn: i.dueOn, left: pence(i.total) - got } : null;
    if (!next) continue;
    const left = gap(now, next.dueOn); const overdue = left < 0;
    const step = overdue ? [...late].reverse().find((d) => d <= -left) : soon.find((d) => d >= left);
    if (step === undefined) continue;
    const people = await peopleOf(p.organisationId, ['owner', 'finance']); const to = people.length ? people : p.email ? [{ email: p.email, name: p.contactName ?? p.name, language: 'en' }] : [];
    if (!to.length) continue;
    if (await once(`bill:${i.id}:${next.dueOn}:${overdue ? 'late' : 'soon'}:${step}`, () => toAll(to, (x) => sendMail(overdue ? 'billLate' : 'billSoon', x, people.length ? '/account/billing' : `/invoice/${i.token}`, [`${i.number}: ${money(next.left, i.currency, x.language === 'ar' ? 'ar' : 'en')}, ${showDay(next.dueOn, x.language)}`])))) sent++;
  }
  return sent;
}

async function duties() {
  const now = today(); let sent = 0;
  const rows = await db().select({ id: users.id, email: users.email, name: users.name, language: users.language, n: sql<number>`count(*)::int`, late: sql<number>`(count(*) filter (where ${tasks.dueOn} < ${now}))::int` }).from(tasks).innerJoin(users, eq(users.id, tasks.assigneeId))
    .where(and(isNull(tasks.doneAt), lte(tasks.dueOn, now), isNull(users.disabledAt), eq(users.emailVerified, true))).groupBy(users.id);
  for (const r of rows) if (await once(`tasks:${r.id}:${now}`, () => sendMail('tasksDue', r, '/staff/tasks', [r.language === 'ar' ? `المستحقة: ${r.n}، المتأخرة منها: ${r.late}` : `Due: ${r.n}, of which late: ${r.late}`]))) sent++;
  return sent;
}

/** Emails the certificates that are waiting to go to their learners. Stops when the mail service refuses, and carries on at the next run. */
export async function sendCertificates(batchId?: string, most = 60) {
  if (!mailReady()) return 0;
  const waiting = await db().select().from(certificates).where(and(eq(certificates.emailWanted, true), isNull(certificates.emailedAt), eq(certificates.status, 'issued'), isNotNull(certificates.learnerEmail), batchId ? eq(certificates.batchId, batchId) : undefined)).orderBy(asc(certificates.createdAt)).limit(most);
  let sent = 0, bad = 0;
  for (const c of waiting) {
    const [mine] = await db().update(certificates).set({ emailedAt: new Date() }).where(and(eq(certificates.id, c.id), isNull(certificates.emailedAt))).returning({ id: certificates.id });
    if (!mine) continue;
    const arabic = /\p{Script=Arabic}/u.test(c.learner);
    if (await sendMail('certificate', { email: c.learnerEmail!, name: c.learner, language: arabic ? 'ar' : 'en' }, `/certificate/${c.number}/${certificateKey(c.number)}`, [`${c.title}, ${c.provider}`])) { sent++; bad = 0; continue; }
    await db().update(certificates).set({ emailedAt: null }).where(eq(certificates.id, c.id));
    if (++bad >= 3) break;
  }
  return sent;
}

export type DailyResult = { renewals: number; bills: number; tasks: number; certificates: number };
/** Reminders and waiting emails. Safe to call at any time and by anyone: it runs at most every three hours, and nothing is sent twice. */
export async function runDaily(force = false): Promise<DailyResult | null> {
  if (!mailReady()) return null;
  const now = new Date(); const [mine] = await db().insert(siteSettings).values({ key: 'jobsRanAt', value: now.toISOString() })
    .onConflictDoUpdate({ target: siteSettings.key, set: { value: now.toISOString(), updatedAt: now }, setWhere: force ? undefined : sql`${siteSettings.updatedAt} < now() - interval '3 hours'` }).returning();
  if (!mine) return null;
  const r = await rules(); const done = { renewals: 0, bills: 0, tasks: 0, certificates: 0 };
  const part = async (k: keyof DailyResult, f: () => Promise<number>) => { try { done[k] = await f(); } catch (e) { console.error(`Reminders (${k}) failed:`, e instanceof Error ? e.message.slice(0, 200) : 'unknown error'); } };
  await part('bills', () => bills(r.soon, r.late)); await part('renewals', () => renewals(r.renew)); await part('tasks', duties); await part('certificates', () => sendCertificates());
  return done;
}

const seen = globalThis as unknown as { icpdJobs?: number };
/** The site has no program that is always running, so ordinary visits set the reminders going, after the page has been sent. */
export function kickDaily() {
  if (Date.now() - (seen.icpdJobs ?? 0) < 15 * 60_000) return;
  seen.icpdJobs = Date.now();
  after(() => runDaily().then(() => {}, (e) => console.error('Reminders failed:', e instanceof Error ? e.message.slice(0, 200) : 'unknown error')));
}
