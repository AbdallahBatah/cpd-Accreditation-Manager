import 'server-only';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/db';
import { courseRequests, invoices, providerFiles, type courseRequestState } from '@/db/schema';
import type { T } from './i18n';
import { paidOf, pence } from './money';

export type RequestState = (typeof courseRequestState.enumValues)[number];
const x = (en: string, ar: string): T => ({ en, ar });
export const requestText: Record<RequestState, T> = { sent: x('New request', 'طلب جديد'), accepted: x('Accepted', 'تم قبوله'), papers: x('Documents needed', 'مطلوب مستندات'), invoiced: x('Invoice sent', 'أُرسلت الفاتورة'), active: x('Course active', 'الدورة مفعّلة'), declined: x('Not accepted', 'لم يُقبل'), cancelled: x('Withdrawn by the provider', 'سحبه المزوّد') };
/** What the provider reads about each state. */
export const requestNext: Record<RequestState, T> = {
  sent: x('We are looking at your request.', 'نراجع طلبك الآن.'), accepted: x('Your request is accepted. We will write to you about the next step before the course is activated.', 'قُبل طلبك. سنخبرك بالخطوة التالية قبل تفعيل الدورة.'), papers: x('Upload the documents below so that we can continue.', 'ارفع المستندات أدناه لنكمل الطلب.'),
  invoiced: x('We sent you an invoice for this course. We activate the course after it is settled.', 'أرسلنا إليك فاتورة لهذه الدورة، ونفعّل الدورة بعد تسويتها.'), active: x('The course is accredited. You can issue its certificates.', 'الدورة معتمدة، ويمكنك إصدار شهاداتها.'), declined: x('We could not accept this course.', 'لم نتمكن من قبول هذه الدورة.'), cancelled: x('You withdrew this request.', 'سحبت هذا الطلب.') };
export const openRequest: RequestState[] = ['sent', 'accepted', 'papers', 'invoiced'];
export const waitingForStaff = sql`(${courseRequests.state} in ('sent', 'accepted') or (${courseRequests.state} = 'papers' and exists (select 1 from provider_files x where x.request_id = ${courseRequests.id} and x.created_at > ${courseRequests.changedAt})) or (${courseRequests.state} = 'invoiced' and exists (select 1 from provider_invoices i where i.id = ${courseRequests.invoiceId} and i.cancelled_at is null and (select coalesce(sum(m.amount), 0) from provider_payments m where m.invoice_id = i.id and m.voided_at is null) >= i.total)))`;

export async function papersOf(ids: string[]) { return ids.length ? db().select().from(providerFiles).where(inArray(providerFiles.requestId, ids)).orderBy(desc(providerFiles.createdAt)) : []; }
/** The invoice sent for a request, following a proforma to the final invoice made from it. */
export async function invoiceOf(id: string | null) {
  if (!id) return null; const get = async (v: string) => (await db().select({ i: invoices, paid: paidOf }).from(invoices).where(and(eq(invoices.id, v))))[0]; let row = await get(id); if (row?.i.finalId) row = (await get(row.i.finalId)) ?? row;
  return row ? { ...row.i, settled: row.i.kind === 'final' && !row.i.cancelledAt && pence(row.paid) >= pence(row.i.total) } : null;
}
