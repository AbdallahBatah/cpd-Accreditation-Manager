import 'server-only';
import { randomInt } from 'node:crypto';
import { and, asc, eq, exists, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { type InvoiceLine, invoices, payments, providers } from '@/db/schema';
import { rules } from './rules';

// No letters or numbers that are easily mixed up, because people read these out.
const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const cleanCode = (v: string) => v.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);

/** The code a company gives to others. Made the first time it is needed, and then kept. */
export async function referralCode(p: { id: string; referralCode: string | null }) {
  if (p.referralCode) return p.referralCode;
  for (let i = 0; i < 5; i++) {
    const code = Array.from({ length: 8 }, () => letters[randomInt(letters.length)]).join('');
    try { await db().update(providers).set({ referralCode: code }).where(and(eq(providers.id, p.id), isNull(providers.referralCode))); } catch { continue; }
    const [row] = await db().select({ code: providers.referralCode }).from(providers).where(eq(providers.id, p.id));
    if (row?.code) return row.code;
  }
  return '';
}
export async function referrerOf(code: string) {
  if (!code) return null;
  const [p] = await db().select({ id: providers.id, name: providers.name }).from(providers).where(eq(providers.referralCode, code));
  return p ?? null;
}

type Company = { id: string; referredBy: string | null };
/** What this company may take off its next invoice: for companies it sent to us that have paid, and once for having been sent itself. */
export async function discountsOpen(p: Company) {
  const r = await rules();
  const sent = r.percent > 0 ? await db().select({ id: providers.id, name: providers.name }).from(providers).where(and(eq(providers.referredBy, p.id), isNull(providers.referralRewardedAt), exists(db().select({ id: payments.id }).from(payments).where(and(eq(payments.providerId, providers.id), isNull(payments.voidedAt)))))).orderBy(asc(providers.createdAt)) : [];
  // No more companies than the ceiling allows are used up at once, so the rest count towards a later invoice.
  const fits = sent.slice(0, Math.max(0, Math.floor((r.most || 100) / (r.percent || 1))));
  const first = r.welcome > 0 && p.referredBy ? !(await db().select({ id: invoices.id }).from(invoices).where(and(eq(invoices.providerId, p.id), isNull(invoices.cancelledAt))).limit(1)).length : false;
  return { sent: fits, percent: fits.length * r.percent, welcome: first ? r.welcome : 0 };
}
/** The discount lines, worked out from the accreditation and renewal amounts on the invoice. */
export async function discountFor(p: Company, lines: InvoiceLine[], want: { referral: boolean; welcome: boolean }): Promise<InvoiceLine[]> {
  if (!want.referral && !want.welcome) return [];
  const base = lines.filter((l) => l.kind === 'accreditation' || l.kind === 'renewal').reduce((n, l) => n + Math.round(Number(l.amount) * 100), 0);
  if (base <= 0) return [];
  const d = await discountsOpen(p); const line = (text: string, percent: number, referrals?: string[]): InvoiceLine => ({ text, amount: (-Math.round(base * percent / 100) / 100).toFixed(2), kind: 'other', ...(referrals && { referrals }) });
  return [...(want.referral && d.percent ? [line(`Referral discount ${d.percent}%`, d.percent, d.sent.map((s) => s.id))] : []), ...(want.welcome && d.welcome ? [line(`Welcome discount ${d.welcome}%`, d.welcome)] : [])];
}
