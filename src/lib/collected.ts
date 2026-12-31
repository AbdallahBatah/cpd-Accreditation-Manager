import 'server-only';
import { asc, desc, eq, ilike, isNull, or } from 'drizzle-orm';
import { isDay, likeText, pick } from '@/components/Filters';
import { db } from '@/db';
import { charges, instalments, invoices, paymentMethod, payments, providers } from '@/db/schema';
import type { Asked } from './filters';
import type { Lang } from './i18n';
import { type Balance, balances, pence } from './money';
import { one } from './page';
import { today } from './providers';

/** What every company paid and still owes, for the page and for its download. */
export async function collected(s: Asked, lang: Lang) {
  const f = { q: one(s.q).trim().slice(0, 80), owes: one(s.owes), from: isDay(one(s.from)), to: isDay(one(s.to)), method: one(s.method) }; const method = pick(f.method, paymentMethod.enumValues); const month = `${today().slice(0, 7)}-01`;
  const [people, due, got, numbers, parts] = await Promise.all([
    db().select({ id: providers.id, name: providers.name, nameAr: providers.nameAr }).from(providers).where(f.q ? or(...[providers.name, providers.nameAr, providers.number, providers.email].map((c) => ilike(c, likeText(f.q)))) : undefined).orderBy(asc(providers.name)),
    db().select({ providerId: charges.providerId, kind: charges.kind, amount: charges.amount, currency: charges.currency, dueOn: charges.dueOn, invoiceId: charges.invoiceId }).from(charges).where(isNull(charges.removedAt)),
    db().select().from(payments).where(isNull(payments.voidedAt)).orderBy(desc(payments.paidOn), desc(payments.createdAt)),
    db().select({ id: invoices.id, number: invoices.number }).from(invoices).where(eq(invoices.kind, 'final')), db().select().from(instalments),
  ]);
  const name = new Map(people.map((p) => [p.id, (lang === 'ar' && p.nameAr) || p.name]));
  const group = <X extends { providerId: string }>(l: X[]) => { const m = new Map<string, X[]>(); for (const x of l) m.set(x.providerId, [...(m.get(x.providerId) ?? []), x]); return m; };
  const dueBy = group(due), gotBy = group(got);
  const each = [...new Set([...dueBy.keys(), ...gotBy.keys()])].map((id) => ({ id, list: balances(dueBy.get(id) ?? [], gotBy.get(id) ?? [], parts), last: gotBy.get(id)?.[0]?.paidOn }));
  // One company's credit never hides what another owes.
  const sums = new Map<string, Balance & { month: number }>();
  for (const { list } of each) for (const b of list) { const t = sums.get(b.currency) ?? { currency: b.currency, fee: 0, total: 0, paid: 0, late: 0, owed: 0, month: 0 }; sums.set(b.currency, { ...t, fee: t.fee + b.fee, total: t.total + b.total, paid: t.paid + b.paid, late: t.late + b.late, owed: t.owed + Math.max(0, b.owed) }); }
  for (const p of got) if (p.paidOn >= month) sums.get(p.currency)!.month += pence(p.amount);
  const rows = each.filter((e) => name.has(e.id) && (f.owes === 'yes' ? e.list.some((b) => b.owed > 0) : f.owes === 'late' ? e.list.some((b) => b.late > 0) : f.owes === 'no' ? e.list.every((b) => b.owed <= 0) : true)).sort((a, b) => (b.list[0]?.owed ?? 0) - (a.list[0]?.owed ?? 0));
  const sort = /^-?(name|fee|total|paid|owed|last)$/.test(one(s.sort)) ? one(s.sort) : ''; const key = sort.replace('-', ''), way = sort.startsWith('-') ? -1 : 1; const val = (e: (typeof rows)[number]) => (key === 'name' ? name.get(e.id) ?? '' : key === 'last' ? e.last ?? '' : Math.max(0, ...e.list.map((b) => b[key as 'fee' | 'total' | 'paid' | 'owed'])));
  if (sort) rows.sort((a, b) => { const x = val(a), y = val(b); return way * (typeof x === 'number' ? x - (y as number) : x.localeCompare(y as string, lang)); });
  const shown = got.filter((p) => name.has(p.providerId) && (!f.from || p.paidOn >= f.from) && (!f.to || p.paidOn <= f.to) && (!method || p.method === method));
  return { f, method, people, due, dueBy, got, gotBy, numbers, name, sums, rows, shown, sort };
}
