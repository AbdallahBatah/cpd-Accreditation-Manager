import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { activities, applications, evidenceData, evidenceFiles, memberships, staffMembers } from '@/db/schema';
import { current } from '@/lib/access';
import { checkWaitingFiles, isId, maySeeEvidence } from '@/lib/applications';
import { audit } from '@/lib/audit';

const plain = (status: number, text = '') => new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'private, no-store' } });

/** Opens one evidence file for the client it belongs to, or for the administration. Every opening is recorded. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await current();
  if (!me || !isId(id)) return plain(404, 'Not found');
  const read = () => db().select({ file: evidenceFiles, app: applications }).from(evidenceFiles)
    .innerJoin(activities, eq(activities.id, evidenceFiles.activityId)).innerJoin(applications, eq(applications.id, activities.applicationId)).where(eq(evidenceFiles.id, id));
  let [row] = await read();
  let allowed = false;
  if (row && me.user.kind === 'staff') {
    const [s] = await db().select().from(staffMembers).where(eq(staffMembers.userId, me.user.id));
    allowed = me.user.twoFactorEnabled && !!s?.roles.includes('administration');
  } else if (row) {
    const [m] = await db().select().from(memberships).where(and(eq(memberships.organisationId, row.app.organisationId), eq(memberships.userId, me.user.id), isNull(memberships.revokedAt)));
    allowed = !!m && maySeeEvidence(m.role);
  }
  if (!row || !allowed) {
    await audit({ actorId: me.user.id, action: 'access.refused', subjectId: id, detail: { area: 'evidence' } });
    return plain(404, 'Not found');
  }
  if (row.file.scan === 'pending') { await checkWaitingFiles([id]); [row] = await read(); }
  if (row.file.scan !== 'clean') return plain(409, 'This file has not passed the safety check. / لم يجتز هذا الملف فحص السلامة.');
  const [body] = await db().select().from(evidenceData).where(eq(evidenceData.fileId, id));
  if (!body) return plain(404, 'Not found');
  await audit({ actorId: me.user.id, action: 'evidence.opened', subjectId: id, detail: { application: row.app.number } });
  return new Response(new Uint8Array(body.data), {
    headers: {
      'content-type': row.file.mime, 'content-length': String(row.file.size), 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox",
      // Always saved, never shown inside the site.
      'content-disposition': `attachment; filename="file.${row.file.name.split('.').pop()?.replace(/[^\w]/g, '')}"; filename*=UTF-8''${encodeURIComponent(row.file.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
    },
  });
}
