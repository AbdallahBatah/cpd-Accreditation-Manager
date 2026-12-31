import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { providerSignatures } from '@/db/schema';
import { isId } from '@/lib/applications';
import { plain, providerAccess } from '@/lib/certificate-access';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [s] = isId(id) ? await db().select().from(providerSignatures).where(eq(providerSignatures.id, id)) : [];
  if (!s?.data || !(await providerAccess(s.providerId))) return plain(404, 'Not found');
  return new Response(new Uint8Array(s.data), { headers: { 'content-type': 'image/png', 'content-length': String(s.data.length), 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" } });
}
