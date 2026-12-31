import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

/** Card payments appear only once both keys are set. */
export const cardReady = () => !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_WEBHOOK_SECRET;
// Stripe counts dinars in thousandths, and wants the last digit to be zero.
export const toStripe = (p: number, currency: string) => (currency === 'JOD' ? p * 10 : p);
export const fromStripe = (n: number, currency: string) => (currency === 'JOD' ? Math.round(n / 10) : n);

export async function checkout(o: { invoiceId: string; providerId: string; number: string; amount: number; currency: string; email: string; back: string; lang: string }) {
  const f = new URLSearchParams({ mode: 'payment', success_url: `${o.back}?paid=1`, cancel_url: o.back, customer_email: o.email, locale: o.lang === 'ar' ? 'auto' : 'en-GB', client_reference_id: o.invoiceId, 'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': o.currency.toLowerCase(), 'line_items[0][price_data][unit_amount]': String(toStripe(o.amount, o.currency)), 'line_items[0][price_data][product_data][name]': `Invoice ${o.number}`, 'metadata[invoice]': o.invoiceId, 'metadata[provider]': o.providerId, 'payment_intent_data[description]': `Invoice ${o.number}` });
  const r = await fetch(`${process.env.STRIPE_API_URL || 'https://api.stripe.com'}/v1/checkout/sessions`, { method: 'POST', headers: { authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'content-type': 'application/x-www-form-urlencoded' }, body: f, signal: AbortSignal.timeout(15_000) });
  const j = (await r.json().catch(() => ({}))) as { url?: string; error?: { message?: string } }; if (!r.ok || !j.url) throw new Error(`Stripe answered ${r.status}: ${j.error?.message?.slice(0, 160) ?? 'no reason'}`); return j.url;
}
/** Checks that a message really came from Stripe, in the last five minutes. */
export function signedByStripe(body: string, header: string | null) {
  const parts = (header ?? '').split(',').map((x) => x.split('=')); const t = parts.find(([k]) => k === 't')?.[1]; const secret = process.env.STRIPE_WEBHOOK_SECRET; if (!t || !secret || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const good = createHmac('sha256', secret).update(`${t}.${body}`).digest(); return parts.some(([k, v]) => { if (k !== 'v1') return false; const got = Buffer.from(v ?? '', 'hex'); return got.length === good.length && timingSafeEqual(got, good); });
}
