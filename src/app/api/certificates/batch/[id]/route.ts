import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { certificates } from '@/db/schema';
import { isId } from '@/lib/applications';
import { pdfResponse, plain, providerAccess } from '@/lib/certificate-access';

/** Everything issued together, one certificate on each page. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const list = isId(id) ? await db().select().from(certificates).where(and(eq(certificates.batchId, id), eq(certificates.status, 'issued'))).orderBy(asc(certificates.learner)) : [];
  if (!list.length || !(await providerAccess(list[0].providerId))) return plain(404, 'Not found');
  return pdfResponse(list, `certificates-${list[0].reference.replace(/[^\w-]/g, '-')}-${list[0].completedOn}`);
}
