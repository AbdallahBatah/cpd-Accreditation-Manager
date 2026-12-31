import 'server-only';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '@/db';
import { chargeKind, charges, instalments, invoices, memberships, paymentMethod, payments, providers, siteSettings, staffMembers } from '@/db/schema';
import { current } from './access';
import type { Lang, T } from './i18n';
import { today } from './providers';

const x = (en: string, ar: string): T => ({ en, ar });
export const currencies: Record<string, T> = { GBP: x('Pounds sterling (GBP)', 'جنيه إسترليني (GBP)'), USD: x('US dollars (USD)', 'دولار أمريكي (USD)'), EUR: x('Euros (EUR)', 'يورو (EUR)'), JOD: x('Jordanian dinars (JOD)', 'دينار أردني (JOD)'), SAR: x('Saudi riyals (SAR)', 'ريال سعودي (SAR)'), AED: x('UAE dirhams (AED)', 'درهم إماراتي (AED)') };
export const chargeText: Record<(typeof chargeKind.enumValues)[number], T> = { accreditation: x('Accreditation', 'اعتماد'), renewal: x('Renewal', 'تجديد'), certificates: x('Certificates', 'شهادات'), other: x('Other', 'أخرى'), vat: x('VAT', 'ضريبة القيمة المضافة') };
export const methodText: Record<(typeof paymentMethod.enumValues)[number], T> = { bank: x('Bank transfer', 'تحويل بنكي'), cash: x('Cash', 'نقداً'), card: x('Card', 'بطاقة'), cheque: x('Cheque', 'شيك'), other: x('Other', 'أخرى') };

export type Invoice = typeof invoices.$inferSelect; export type Charge = typeof charges.$inferSelect; export type Payment = typeof payments.$inferSelect;

/** Sums are made in pence, so no part of a penny is ever lost. */
export const pence = (v: string | number) => Math.round(Number(v) * 100);
export const plainAmount = (p: number) => (p / 100).toFixed(2);
export const money = (p: number, currency: string, lang: Lang = 'en') => {
  const n = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(p) / 100);
  return `${p < 0 ? '-' : ''}${lang === 'ar' ? `${n} ${currency}` : `${currency} ${n}`}`;
};
/** Reads what a person typed, such as 1,250.50 or ١٢٥٠. Null when it is not an amount. */
export function readAmount(v: string, minus = false) {
  const t = v.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace('٫', '.').replace(/[,٬\s]/g, '');
  if (!/^-?\d{1,8}(\.\d{1,2})?$/.test(t)) return null;
  const p = pence(t); return p === 0 || (p < 0 && !minus) ? null : p;
}

export type InvoiceState = 'cancelled' | 'replaced' | 'proforma' | 'paid' | 'overdue' | 'part' | 'unpaid';
export const stateText: Record<InvoiceState, T> = { cancelled: x('Cancelled', 'ملغاة'), replaced: x('Final invoice issued', 'صدرت الفاتورة النهائية'), proforma: x('Proforma', 'مبدئية'), paid: x('Paid', 'مدفوعة'), overdue: x('Overdue', 'متأخرة'), part: x('Partly paid', 'مدفوعة جزئياً'), unpaid: x('Not paid', 'غير مدفوعة') };
/** `late` is whether anything on it should already have been paid. */
export const invoiceState = (i: Invoice, paid: number, late = !!i.dueOn && i.dueOn < today() && paid < pence(i.total)): InvoiceState => (i.cancelledAt ? 'cancelled' : i.kind === 'proforma' ? (i.finalId ? 'replaced' : 'proforma') : paid >= pence(i.total) ? 'paid' : late ? 'overdue' : paid > 0 ? 'part' : 'unpaid');
// Written out in full: inside a query on one table the library drops table names, and "id" would then mean the payment.
export const paidOf = sql<string>`(select coalesce(sum(pp.amount), 0) from provider_payments pp where pp.invoice_id = "provider_invoices"."id" and pp.voided_at is null)`;

/** What should have been paid by now: the instalments that have come due, or the whole invoice once its date has passed. */
export const lateSql = (now: string) => sql<boolean>`(case when exists (select 1 from invoice_instalments ii where ii.invoice_id = "provider_invoices"."id")
  then coalesce((select sum(ii.amount) from invoice_instalments ii where ii.invoice_id = "provider_invoices"."id" and ii.due_on < ${now}), 0) > ${paidOf}
  else coalesce("provider_invoices"."due_on" < ${now}, false) and ${paidOf} < "provider_invoices"."total" end)`;
export type Part = { invoiceId: string; id: string; amount: string; dueOn: string };
/** Which instalments are covered by what was paid, oldest first. */
export function planOf(parts: Part[], paid: number) {
  let left = paid; const now = today();
  return [...parts].sort((a, b) => a.dueOn.localeCompare(b.dueOn)).map((p) => { const need = pence(p.amount), got = Math.min(left, need); left -= got; return { ...p, need, got, state: got >= need ? 'paid' as const : p.dueOn < now ? 'late' as const : 'open' as const }; });
}

export type Balance = { currency: string; fee: number; total: number; paid: number; late: number; owed: number };
/** What each currency adds up to. `late` is what should already have been paid. */
export function balances(list: Pick<Charge, 'kind' | 'amount' | 'currency' | 'dueOn' | 'invoiceId'>[], got: Pick<Payment, 'amount' | 'currency'>[], parts: Part[] = []): Balance[] {
  const by = new Map<string, Balance>(); const of = (c: string) => by.get(c) ?? by.set(c, { currency: c, fee: 0, total: 0, paid: 0, late: 0, owed: 0 }).get(c)!; const now = today();
  // An invoice paid in instalments is late only by the instalments that have come due.
  const planned = new Set(parts.map((x) => x.invoiceId)); const counted = new Set<string>();
  for (const c of list) { const b = of(c.currency); const p = pence(c.amount); b.total += p; if (c.kind === 'accreditation' || c.kind === 'renewal') b.fee += p; if (c.invoiceId && planned.has(c.invoiceId)) { if (!counted.has(c.invoiceId)) { counted.add(c.invoiceId); b.late += parts.filter((x) => x.invoiceId === c.invoiceId && x.dueOn < now).reduce((n, x) => n + pence(x.amount), 0); } } else if (c.dueOn && c.dueOn < now) b.late += p; }
  for (const g of got) of(g.currency).paid += pence(g.amount);
  for (const b of by.values()) { b.owed = b.total - b.paid; b.late = Math.max(0, Math.min(b.owed, b.late - b.paid)); }
  return [...by.values()].sort((a, b) => b.total - a.total);
}

type Reader = Pick<ReturnType<typeof db>, 'select'>;
/** Everything about one provider's money. */
export async function moneyOf(providerId: string, tx: Reader = db()) {
  const [list, bills, got, parts] = await Promise.all([
    tx.select().from(charges).where(and(eq(charges.providerId, providerId), isNull(charges.removedAt))).orderBy(asc(charges.createdAt)),
    tx.select().from(invoices).where(eq(invoices.providerId, providerId)).orderBy(desc(invoices.createdAt)),
    tx.select().from(payments).where(eq(payments.providerId, providerId)).orderBy(desc(payments.paidOn), desc(payments.createdAt)),
    tx.select({ id: instalments.id, invoiceId: instalments.invoiceId, amount: instalments.amount, dueOn: instalments.dueOn }).from(instalments).innerJoin(invoices, eq(invoices.id, instalments.invoiceId)).where(eq(invoices.providerId, providerId)),
  ]);
  const valid = got.filter((p) => !p.voidedAt); const paid = new Map<string, number>();
  for (const p of valid) if (p.invoiceId) paid.set(p.invoiceId, (paid.get(p.invoiceId) ?? 0) + pence(p.amount));
  const bill = (i: Invoice) => { const p = paid.get(i.id) ?? 0, plan = planOf(parts.filter((x) => x.invoiceId === i.id), p); return { ...i, paid: p, plan, state: plan.length ? invoiceState(i, p, plan.some((x) => x.state === 'late')) : invoiceState(i, p) }; };
  return { charges: list, invoices: bills.map(bill), payments: got, balances: balances(list, valid, parts) };
}
export type Money = Awaited<ReturnType<typeof moneyOf>>;

/** Who may see a provider's money: finance staff, and the owner or finance person of that provider's own account. */
export async function moneyAccess(providerId: string) {
  const me = await current();
  if (!me) return null;
  if (me.user.kind === 'staff') { const [s] = await db().select().from(staffMembers).where(eq(staffMembers.userId, me.user.id)); return me.user.twoFactorEnabled && s?.roles.includes('finance') ? 'staff' as const : null; }
  const [m] = await db().select({ id: memberships.id }).from(providers).innerJoin(memberships, eq(memberships.organisationId, providers.organisationId))
    .where(and(eq(providers.id, providerId), eq(memberships.userId, me.user.id), isNull(memberships.revokedAt), inArray(memberships.role, ['owner', 'finance']))).limit(1);
  return m ? 'client' as const : null;
}

export const INVOICE_SETTINGS = ['invoiceBank', 'invoiceVat', 'invoiceVatRate'] as const;
export async function invoiceSettings(tx: Reader = db()) {
  const rows = await tx.select().from(siteSettings).where(inArray(siteSettings.key, [...INVOICE_SETTINGS]));
  const get = (k: string) => rows.find((r) => r.key === k)?.value ?? '';
  return { bank: get('invoiceBank'), vat: get('invoiceVat'), vatRate: get('invoiceVatRate') };
}
