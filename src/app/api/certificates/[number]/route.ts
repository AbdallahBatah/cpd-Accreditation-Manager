import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { certificates } from '@/db/schema';
import { pdfResponse, plain, providerAccess } from '@/lib/certificate-access';
import { isCertificateNumber } from '@/lib/certificates';

export async function GET(_: Request, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const [c] = isCertificateNumber(number) ? await db().select().from(certificates).where(eq(certificates.number, number)) : [];
  if (!c || !(await providerAccess(c.providerId))) return plain(404, 'Not found');
  if (c.status !== 'issued') return plain(409, 'This certificate is no longer in use. / هذه الشهادة لم تعد مستخدمة.');
  return pdfResponse([c], c.number);
}
