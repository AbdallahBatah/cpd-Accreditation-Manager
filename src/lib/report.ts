import 'server-only';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { db } from '@/db';
import { instalments, invoices, payments, providers } from '@/db/schema';
import { paidOf, pence, planOf } from './money';
import { today } from './providers';

export type MonthRow = { month: string; currency: string; invoiced: number; received: number };
export type Debt = { providerId: string; name: string; nameAr: string | null; number: string; id: string; currency: string; dueOn: string | null; left: number; late: number; days: number };
export const ages = [[0, 'soon'], [30, 'd30'], [60, 'd60'], [90, 'd90'], [100_000, 'more']] as const;
export const ageOf = (days: number) => ages.find(([n]) => days <= n)![1];

/** Money for one year: invoiced and received in each month, by method, and what is still owed today. */
export async function moneyReport(year: string) {
  const from = `${year}-01-01`, to = `${year}-12-31`;
  const [billed, got, methods, open, parts, years] = await Promise.all([
    db().select({ m: sql<string>`to_char(${invoices.issuedOn}, 'YYYY-MM')`, c: invoices.currency, sum: sql<string>`sum(${invoices.total})` }).from(invoices).where(and(eq(invoices.kind, 'final'), isNull(invoices.cancelledAt), sql`${invoices.issuedOn} between ${from} and ${to}`)).groupBy(sql`1`, invoices.currency),
    db().select({ m: sql<string>`to_char(${payments.paidOn}, 'YYYY-MM')`, c: payments.currency, sum: sql<string>`sum(${payments.amount})` }).from(payments).where(and(isNull(payments.voidedAt), sql`${payments.paidOn} between ${from} and ${to}`)).groupBy(sql`1`, payments.currency),
    db().select({ method: payments.method, c: payments.currency, sum: sql<string>`sum(${payments.amount})`, n: sql<number>`count(*)::int` }).from(payments).where(and(isNull(payments.voidedAt), sql`${payments.paidOn} between ${from} and ${to}`)).groupBy(payments.method, payments.currency),
    db().select({ i: invoices, paid: paidOf, name: providers.name, nameAr: providers.nameAr }).from(invoices).innerJoin(providers, eq(providers.id, invoices.providerId)).where(and(eq(invoices.kind, 'final'), isNull(invoices.cancelledAt), sql`${paidOf} < ${invoices.total}`)),
    db().select().from(instalments),
    db().select({ y: sql<string>`distinct to_char(${payments.paidOn}, 'YYYY')` }).from(payments),
  ]);
  const months = new Map<string, MonthRow>(); const of = (m: string, c: string) => months.get(m + c) ?? months.set(m + c, { month: m, currency: c, invoiced: 0, received: 0 }).get(m + c)!;
  for (const b of billed) of(b.m, b.c).invoiced = pence(b.sum);
  for (const g of got) of(g.m, g.c).received = pence(g.sum);
  const now = today(); const gap = (d: string) => Math.round((Date.parse(now) - Date.parse(d)) / 86_400_000);
  const debts: Debt[] = open.map(({ i, paid, name, nameAr }) => {
    const p = pence(paid), left = pence(i.total) - p; const plan = planOf(parts.filter((x) => x.invoiceId === i.id), p); const first = plan.find((x) => x.state !== 'paid');
    const dueOn = plan.length ? first?.dueOn ?? i.dueOn : i.dueOn; const late = plan.length ? plan.filter((x) => x.state === 'late').reduce((n, x) => n + x.need - x.got, 0) : i.dueOn && i.dueOn < now ? left : 0;
    return { providerId: i.providerId, name, nameAr, number: i.number, id: i.id, currency: i.currency, dueOn, left, late, days: late && dueOn ? gap(dueOn) : 0 };
  }).sort((a, b) => b.days - a.days || b.left - a.left);
  const total = <K extends string>(list: { currency: string; v: Record<K, number> }[], keys: K[]) => { const m = new Map<string, Record<K, number>>(); for (const x of list) { const t = m.get(x.currency) ?? (Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>); for (const k of keys) t[k] += x.v[k]; m.set(x.currency, t); } return [...m].sort(([a], [b]) => a.localeCompare(b)); };
  const rows = [...months.values()].sort((a, b) => b.month.localeCompare(a.month) || a.currency.localeCompare(b.currency));
  return { rows, methods: methods.map((m) => ({ ...m, sum: pence(m.sum) })).sort((a, b) => b.sum - a.sum), debts, years: [...new Set([now.slice(0, 4), ...years.map((x) => x.y)])].sort().reverse(),
    sums: total(rows.map((r) => ({ currency: r.currency, v: { invoiced: r.invoiced, received: r.received } })), ['invoiced', 'received']), owed: total(debts.map((d) => ({ currency: d.currency, v: { left: d.left, late: d.late } })), ['left', 'late']) };
}
