import 'server-only';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { memberships, providerFileData, providerFiles, providers, staffMembers } from '@/db/schema';
import { current } from './access';
import { certificatePdf } from './certificate-pdf';
import type { Certificate } from './certificates';
import { isFull } from './roles';

/** Whether this person may open things that belong to a provider: full staff, or people in the provider's own account. */
export async function providerAccess(providerId: string | null) {
  const me = await current();
  if (!me) return null;
  if (me.user.kind === 'staff') {
    const [s] = await db().select().from(staffMembers).where(eq(staffMembers.userId, me.user.id));
    return me.user.twoFactorEnabled && isFull(s?.roles ?? []) ? { me, staff: true as const, role: null, provider: null } : null;
  }
  const [row] = await db().select({ provider: providers, role: memberships.role }).from(providers)
    .innerJoin(memberships, and(eq(memberships.organisationId, providers.organisationId), eq(memberships.userId, me.user.id), isNull(memberships.revokedAt)))
    .where(providerId ? eq(providers.id, providerId) : undefined).limit(1);
  return row ? { me, staff: false as const, ...row } : null;
}

export const plain = (status: number, text: string) => new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'private, no-store' } });
export const sameSite = (req: Request) => {
  const origin = req.headers.get('origin'); const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  return !!origin && URL.canParse(origin) && new URL(origin).host === host;
};

export async function pdfResponse(list: Certificate[], file: string) {
  const [logo] = await db().select({ data: providerFileData.data }).from(providerFiles).innerJoin(providerFileData, eq(providerFileData.fileId, providerFiles.id))
    .where(and(eq(providerFiles.kind, 'logo'), eq(providerFiles.providerId, list[0].providerId), eq(providerFiles.approved, true))).limit(1);
  const pdf = await certificatePdf(list, logo?.data);
  return new Response(new Uint8Array(pdf), { headers: { 'content-type': 'application/pdf', 'content-length': String(pdf.length), 'content-disposition': `attachment; filename="${file}.pdf"`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
}
