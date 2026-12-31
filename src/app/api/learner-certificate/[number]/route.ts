import { and, eq } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { db } from '@/db';
import { certificates } from '@/db/schema';
import { pdfResponse, plain } from '@/lib/certificate-access';
import { isCertificateNumber } from '@/lib/certificates';
import { keyWorks, LEARNER_COOKIE, readPass } from '@/lib/learners';

/** For the learner: with the key from their email, or after opening their own list. */
export async function GET(req: Request, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params; const key = new URL(req.url).searchParams.get('key');
  const [c] = isCertificateNumber(number) ? await db().select().from(certificates).where(and(eq(certificates.number, number), eq(certificates.status, 'issued'))) : [];
  const email = key ? null : readPass('visit', (await cookies()).get(LEARNER_COOKIE)?.value);
  if (!c || !(key ? keyWorks(number, key) : email && c.learnerEmail === email)) return plain(404, 'Not found');
  return pdfResponse([c], c.number);
}
