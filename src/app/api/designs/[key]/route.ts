import { eq } from 'drizzle-orm';
import { isReady } from '@/content/designs';
import { db } from '@/db';
import { designs } from '@/db/schema';
import { isId } from '@/lib/applications';
import { pdfResponse, plain, providerAccess } from '@/lib/certificate-access';
import { current } from '@/lib/access';
import { today } from '@/lib/providers';

/** A sample certificate in one design. An uploaded design is only ever shown as a drawn PDF, never as a web page. */
export async function GET(_: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params; const [d] = isId(key) ? await db().select({ providerId: designs.providerId }).from(designs).where(eq(designs.id, key)) : [];
  const allowed = isReady(key) || (d && !d.providerId) ? !!(await current()) : d ? !!(await providerAccess(d.providerId)) : false;
  if (!allowed) return plain(404, 'Not found');
  const none = '00000000-0000-0000-0000-000000000000';
  return pdfResponse([{ id: none, number: 'SAMPLE', batchId: none, providerId: d?.providerId ?? none, recordId: none, learner: 'Name of the participant', hours: '12', title: 'Title of the accredited course', provider: 'Name of the provider', reference: 'ICPD-0000-000000', startedOn: today(), completedOn: today(), days: null, issuedOn: today(), status: 'issued', statusReason: null, statusAt: null, replacedBy: null, paid: true, extras: null, template: key === 'classic' ? null : key, learnerEmail: null, emailWanted: false, emailedAt: null, createdAt: new Date() }], 'design', true);
}
