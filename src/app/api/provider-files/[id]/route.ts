import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { providerFileData, providerFiles } from '@/db/schema';
import { isId } from '@/lib/applications';
import { plain, providerAccess } from '@/lib/certificate-access';
import { mayOpenResource } from '@/lib/resources';

/** Opens a logo, an agreement or a library document for the people it is meant for. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [f] = isId(id) ? await db().select().from(providerFiles).where(eq(providerFiles.id, id)) : [];
  const who = f && await providerAccess(f.providerId);
  // The library is for accredited providers.
  if (!f || !who || (!who.staff && !f.shared) || (!who.staff && !f.providerId && !(await mayOpenResource(who.provider, id)))) return plain(404, 'Not found');
  const [body] = await db().select().from(providerFileData).where(eq(providerFileData.fileId, id));
  if (!body) return plain(404, 'Not found');
  return new Response(new Uint8Array(body.data), { headers: {
    'content-type': f.mime, 'content-length': String(f.size), 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox",
    'content-disposition': f.kind === 'logo' ? 'inline' : `attachment; filename="file.${f.name.split('.').pop()?.replace(/[^\w]/g, '')}"; filename*=UTF-8''${encodeURIComponent(f.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
  } });
}
