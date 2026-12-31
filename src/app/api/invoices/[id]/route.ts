import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { invoices } from '@/db/schema';
import { isId } from '@/lib/applications';
import { plain } from '@/lib/certificate-access';
import { invoicePdf } from '@/lib/invoice-pdf';
import { moneyAccess, paidOf, pence } from '@/lib/money';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [row] = isId(id) ? await db().select({ i: invoices, paid: paidOf }).from(invoices).where(eq(invoices.id, id)) : [];
  if (!row || !(await moneyAccess(row.i.providerId))) return plain(404, 'Not found');
  const pdf = await invoicePdf(row.i, pence(row.paid));
  return new Response(new Uint8Array(pdf), { headers: { 'content-type': 'application/pdf', 'content-length': String(pdf.length), 'content-disposition': `inline; filename="${row.i.number}.pdf"`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
}
