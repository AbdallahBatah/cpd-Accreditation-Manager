import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { providerFileData, providerFiles, providers } from '@/db/schema';
import { isId } from '@/lib/applications';
import { plain } from '@/lib/certificate-access';

/** The approved logo of a provider that agreed to be listed. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [f] = isId(id) ? await db().select({ data: providerFileData.data, mime: providerFiles.mime }).from(providerFiles).innerJoin(providerFileData, eq(providerFileData.fileId, providerFiles.id)).innerJoin(providers, eq(providers.id, providerFiles.providerId))
    .where(and(eq(providers.id, id), eq(providers.listed, true), eq(providers.active, true), eq(providers.stage, 'accredited'), eq(providerFiles.kind, 'logo'), eq(providerFiles.approved, true))).limit(1) : [];
  if (!f || !/^image\/(png|jpeg)$/.test(f.mime)) return plain(404, 'Not found');
  return new Response(new Uint8Array(f.data), { headers: { 'content-type': f.mime, 'cache-control': 'public, max-age=600', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" } });
}
