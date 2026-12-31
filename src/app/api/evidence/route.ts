import { createHash } from 'node:crypto';
import { and, count, eq, isNull } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { formFor } from '@/content/application-forms';
import { db } from '@/db';
import { activities, applications, evidenceData, evidenceFiles, memberships } from '@/db/schema';
import { current } from '@/lib/access';
import { editable, isId, mayEdit } from '@/lib/applications';
import { audit } from '@/lib/audit';
import { fileType, MAX_FILE, safeName } from '@/lib/file-types';
import { asLang } from '@/lib/i18n';
import { scanFile } from '@/lib/scan';
import { tooMany } from '@/lib/throttle';

const MAX_PER_ACTIVITY = 60;
type Outcome = 'ok' | 'infected' | 'size' | 'type' | 'none' | 'many' | 'slow' | 'locked' | 'refused' | 'failed';

/** Receives one evidence file. This is a web address of its own because files are too large for an ordinary form action. */
export async function POST(req: Request) {
  // Only our own pages may send here.
  const origin = req.headers.get('origin'); const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) return new Response(null, { status: 403 });
  const q = new URL(req.url).searchParams;
  const lang = asLang(q.get('lang') ?? ''); const activityId = q.get('activity') ?? ''; const item = q.get('item') ?? '';
  let back = `/${lang}/account/applications`;
  const answer = (o: Outcome) => (req.headers.get('accept')?.includes('application/json')
    ? NextResponse.json({ result: o }, { status: o === 'ok' ? 200 : 400 })
    : new NextResponse(null, { status: 303, headers: { location: `${back}?upload=${o}&item=${encodeURIComponent(item)}#${encodeURIComponent(item)}` } }));
  try {
    const me = await current();
    if (!me || me.user.kind !== 'client' || !isId(activityId)) return answer('refused');
    // Sent size, with a little room for the form around the file. Requests that hide their size are not read at all.
    const length = Number(req.headers.get('content-length'));
    const find = (from: Pick<ReturnType<typeof db>, 'select'>) => from.select({ app: applications, activity: activities, role: memberships.role }).from(activities)
      .innerJoin(applications, eq(applications.id, activities.applicationId))
      .innerJoin(memberships, and(eq(memberships.organisationId, applications.organisationId), eq(memberships.userId, me.user.id), isNull(memberships.revokedAt)))
      .where(and(eq(activities.id, activityId), isNull(activities.removedAt)));
    const [row] = await find(db());
    if (!row || !mayEdit(row.role) || !formFor(row.activity.category, row.activity.formVersion).evidence.some((e) => e.key === item)) {
      await audit({ actorId: me.user.id, action: 'access.refused', subjectId: activityId, detail: { area: 'upload' } });
      return answer('refused');
    }
    back += `/${row.app.id}/activities/${activityId}`;
    if (!editable(row.app.status)) return answer('locked');
    if (!length || length > MAX_FILE + 20_000) return answer('size');
    if (await tooMany(`upload:${me.user.id}`, 120, 60)) return answer('slow');
    const file = (await req.formData()).get('file');
    if (!(file instanceof File) || !file.size) return answer('none');
    if (file.size > MAX_FILE) return answer('size');
    const data = Buffer.from(await file.arrayBuffer()); const name = safeName(file.name); const mime = fileType(name, data);
    if (!mime) return answer('type');
    const scan = await scanFile(data);
    const outcome = await db().transaction(async (tx): Promise<Outcome> => {
      const [app] = await tx.select().from(applications).where(eq(applications.id, row.app.id)).for('update');
      if (!editable(app.status)) return 'locked';
      const [still] = await find(tx);
      if (!still || !mayEdit(still.role)) return 'refused';
      const [n] = await tx.select({ n: count() }).from(evidenceFiles).where(and(eq(evidenceFiles.activityId, activityId), isNull(evidenceFiles.removedAt)));
      if (n.n >= MAX_PER_ACTIVITY) return 'many';
      const [made] = await tx.insert(evidenceFiles).values({ activityId, item, name, mime, size: data.length, sha256: createHash('sha256').update(data).digest('hex'), scan, uploadedBy: me.user.id, ...(scan === 'infected' ? { removedAt: new Date() } : {}) }).returning({ id: evidenceFiles.id });
      if (scan !== 'infected') await tx.insert(evidenceData).values({ fileId: made.id, data });
      await tx.update(applications).set({ updatedAt: new Date() }).where(eq(applications.id, app.id));
      await audit({ actorId: me.user.id, action: scan === 'infected' ? 'evidence.infected' : 'evidence.added', subjectId: made.id, detail: { application: app.number, item } }, tx);
      return scan === 'infected' ? 'infected' : 'ok';
    });
    return answer(outcome);
  } catch (e) {
    console.error('Could not store a file:', e instanceof Error ? e.message.slice(0, 200) : 'unknown error');
    return answer('failed');
  }
}
