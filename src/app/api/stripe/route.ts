import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { invoices, payments, providers } from '@/db/schema';
import { isId } from '@/lib/applications';
import { audit } from '@/lib/audit';
import { currencies, money, moneyOf, paidOf, pence, plainAmount } from '@/lib/money';
import { today } from '@/lib/providers';
import { fromStripe, signedByStripe } from '@/lib/stripe';
import { randomUUID } from 'node:crypto';

type Session = { id: string; payment_status?: string; amount_total?: number; currency?: string; metadata?: { invoice?: string; provider?: string } };
/** Stripe reports a finished card payment here. The same report can arrive many times and is recorded once. */
export async function POST(req: Request) {
  const body = await req.text(); if (body.length > 200_000 || !signedByStripe(body, req.headers.get('stripe-signature'))) return new Response('Bad signature', { status: 400 });
  const e = JSON.parse(body) as { type: string; data: { object: Session } }; const s = e.data?.object; if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(e.type) || s.payment_status !== 'paid') return new Response('ok');
  const invoiceId = s.metadata?.invoice ?? '', providerId = s.metadata?.provider ?? '', currency = (s.currency ?? '').toUpperCase(); const amount = fromStripe(s.amount_total ?? 0, currency); if (!isId(invoiceId) || !isId(providerId) || !(currency in currencies) || amount <= 0) return new Response('ok');
  await db().transaction(async (tx) => {
    const [p] = await tx.select().from(providers).where(eq(providers.id, providerId)).for('update'); if (!p) return;
    const [i] = await tx.select({ i: invoices, paid: paidOf }).from(invoices).where(and(eq(invoices.id, invoiceId), eq(invoices.providerId, providerId), eq(invoices.kind, 'final'), eq(invoices.currency, currency), isNull(invoices.cancelledAt)));
    // Money that no longer fits its invoice is still kept, as a payment on the account.
    const fits = i && amount <= pence(i.i.total) - pence(i.paid); const [row] = await tx.insert(payments).values({ id: randomUUID(), providerId, invoiceId: fits ? invoiceId : null, amount: plainAmount(amount), currency, paidOn: today(), method: 'card', reference: i ? `Card, ${i.i.number}` : 'Card', externalId: s.id }).onConflictDoNothing({ target: payments.externalId }).returning(); if (!row) return;
    await audit({ actorId: null, action: 'money.card_paid', subjectId: providerId, detail: { name: p.name, amount: money(amount, currency), invoice: i?.i.number ?? '', ...(!fits && { note: 'Kept on the account: more than was left on the invoice' }) } }, tx);
    const all = (await moneyOf(providerId, tx)).balances; if (p.payment === 'due' && all.some((b) => b.total > 0) && all.every((b) => b.owed <= 0)) await tx.update(providers).set({ payment: 'paid' }).where(eq(providers.id, providerId));
  });
  revalidatePath('/en', 'layout'); revalidatePath('/ar', 'layout'); return new Response('ok');
}
