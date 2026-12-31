import 'server-only';
import type { Lang } from './i18n';
import { chargeText, methodText, type Money, pence } from './money';

export type Line = { key: string; date: string; text: string; number?: string; invoiceId?: string; debit: number; credit: number; balance: number };
export type Statement = { currency: string; opening: number; lines: Line[]; debit: number; credit: number; closing: number };
const londonDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(d);

/** What the company was asked to pay (debit) and what it paid (credit), oldest first, with the balance after each line.
 *  It is built from the same amounts and payments as the totals, so the last balance is always what is left to pay. */
export function statementOf(m: Money, lang: Lang, from = '', to = ''): Statement[] {
  const say = (en: string, ar: string) => (lang === 'ar' ? ar : en); const all: (Omit<Line, 'balance'> & { currency: string; at: number })[] = []; const bills = new Map(m.invoices.map((i) => [i.id, i])); const sums = new Map<string, number>();
  for (const c of m.charges) {
    if (c.invoiceId && bills.has(c.invoiceId)) { sums.set(c.invoiceId, (sums.get(c.invoiceId) ?? 0) + pence(c.amount)); continue; }
    const p = pence(c.amount); all.push({ key: c.id, date: londonDay(c.createdAt), currency: c.currency, at: +c.createdAt, text: `${c.label || chargeText[c.kind][lang]}${say(' (not invoiced yet)', ' (لم تصدر له فاتورة بعد)')}`, debit: Math.max(0, p), credit: Math.max(0, -p) });
  }
  for (const [id, p] of sums) { const i = bills.get(id)!; all.push({ key: id, date: i.issuedOn, currency: i.currency, at: +i.createdAt, text: i.kind === 'final' ? say('Invoice', 'فاتورة') : say('Proforma invoice', 'فاتورة مبدئية'), number: i.number, invoiceId: id, debit: Math.max(0, p), credit: Math.max(0, -p) }); }
  for (const p of m.payments) if (!p.voidedAt) { const i = p.invoiceId ? bills.get(p.invoiceId) : undefined; const n = pence(p.amount); all.push({ key: p.id, date: p.paidOn, currency: p.currency, at: +p.createdAt, text: [i ? say(`Payment for ${i.number}`, `دفعة عن ${i.number}`) : say('Payment', 'دفعة'), methodText[p.method][lang], p.reference].filter(Boolean).join(say(', ', '، ')), debit: 0, credit: n }); }
  const cur = [...new Set(all.map((x) => x.currency))].sort();
  return cur.map((currency) => {
    let run = 0, opening = 0, debit = 0, credit = 0; const lines: Line[] = [];
    for (const { at: _, currency: __, ...x } of all.filter((x) => x.currency === currency).sort((a, b) => a.date.localeCompare(b.date) || +(a.credit > 0) - +(b.credit > 0) || a.at - b.at)) {
      if (to && x.date > to) continue; run += x.debit - x.credit; if (from && x.date < from) { opening = run; continue; } debit += x.debit; credit += x.credit; lines.push({ ...x, balance: run });
    }
    return { currency, opening, lines, debit, credit, closing: run };
  });
}
