'use server';

import { redirect } from 'next/navigation';
import { requireClient } from '@/lib/access';
import { words, type FormState } from '@/lib/form';
import { asLang } from '@/lib/i18n';
import { moneyOf, pence } from '@/lib/money';
import { providerOf } from '@/lib/providers';
import { site } from '@/lib/site';
import { cardReady, checkout } from '@/lib/stripe';
import { tooMany } from '@/lib/throttle';

/** Opens the payment page for the next instalment, or for what is left. The amount never comes from the browser. */
export async function payByCard(langIn: string, invoiceId: string): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireClient(lang); const p = await providerOf(me.organisation.id); if (!p || !cardReady() || !['owner', 'finance'].includes(me.membership.role)) return { message: say('Card payment is not available.', 'الدفع بالبطاقة غير متاح.') };
  const i = (await moneyOf(p.id)).invoices.find((x) => x.id === invoiceId); if (!i || !['unpaid', 'part', 'overdue'].includes(i.state)) return { message: say('This invoice no longer needs a payment.', 'لم تعد هذه الفاتورة بحاجة إلى دفع.') };
  if (await tooMany(`card:${me.user.id}`, 20, 60)) return { message: say('Too many tries. Wait an hour, or pay by bank transfer.', 'محاولات كثيرة. انتظر ساعة أو ادفع بتحويل بنكي.') };
  const part = i.plan.find((x) => x.state !== 'paid'); const amount = part ? part.need - part.got : pence(i.total) - i.paid; let url = '';
  try { url = await checkout({ invoiceId, providerId: p.id, number: i.number, amount, currency: i.currency, email: me.user.email, back: `${site.url}/${lang}/account/billing`, lang }); } catch (e) { console.error('Card payment:', e instanceof Error ? e.message : 'unknown error'); return { message: say('The payment page did not open. Try again, or pay by bank transfer.', 'لم تُفتح صفحة الدفع. حاول مرة أخرى أو ادفع بتحويل بنكي.') }; }
  redirect(url);
}
