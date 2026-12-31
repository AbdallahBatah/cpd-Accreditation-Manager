import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { agreements, memberships, providers, staffMembers, users } from '@/db/schema';
import { current } from '@/lib/access';
import { agreementPdf } from '@/lib/agreements';
import { isId } from '@/lib/applications';
import { plain } from '@/lib/certificate-access';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const me = await current(); if (!me || !isId(id)) return plain(404, 'Not found');
  const [x] = await db().select({ a: agreements, p: providers, email: users.email }).from(agreements).innerJoin(providers, eq(providers.id, agreements.providerId)).leftJoin(users, eq(users.id, agreements.signedBy)).where(eq(agreements.id, id)); if (!x) return plain(404, 'Not found');
  const [ok] = me.user.kind === 'staff' ? (me.user.twoFactorEnabled ? (await db().select().from(staffMembers).where(eq(staffMembers.userId, me.user.id))).filter((s) => s.roles.includes('administration')) : [])
    : x.p.organisationId ? await db().select({ id: memberships.id }).from(memberships).where(and(eq(memberships.organisationId, x.p.organisationId), eq(memberships.userId, me.user.id), isNull(memberships.revokedAt))) : []; if (!ok) return plain(404, 'Not found');
  return new Response(new Uint8Array(await agreementPdf(x.a, x.p.name, x.email)), { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="${x.a.number}.pdf"`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
}
