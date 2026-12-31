import { count, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { db } from '@/db';
import { courseRequests, providerFileData, providerFiles } from '@/db/schema';
import { isId } from '@/lib/applications';
import { audit } from '@/lib/audit';
import { providerAccess, sameSite } from '@/lib/certificate-access';
import { openRequest } from '@/lib/course-requests';
import { fileType, MAX_FILE, safeName } from '@/lib/file-types';
import { asLang } from '@/lib/i18n';
import { tellStaff } from '@/lib/mail';
import { scanFile } from '@/lib/scan';
import { tooMany } from '@/lib/throttle';
import { after } from 'next/server';

/** Documents for a course request. Only PDF and pictures, because a client's Office file could carry macros. */
export async function POST(req: Request) {
  if (!sameSite(req)) return new Response(null, { status: 403 });
  const q = new URL(req.url).searchParams; const lang = asLang(q.get('lang') ?? ''), id = q.get('request') ?? ''; let page = `/${lang}`;
  const answer = (o: string) => new NextResponse(null, { status: 303, headers: { location: `${page}?upload=${o}` } });
  try {
    const [r] = isId(id) ? await db().select().from(courseRequests).where(eq(courseRequests.id, id)) : []; const who = r && await providerAccess(r.providerId);
    if (!r || !who || (!who.staff && !['owner', 'editor'].includes(who.role))) return answer('refused');
    page = who.staff ? `/${lang}/staff/course-requests/${id}` : `/${lang}/account/course-requests`; if (!openRequest.includes(r.state)) return answer('refused');
    const length = Number(req.headers.get('content-length')); if (!length || length > 25 * 1024 * 1024 + 20_000) return answer('count');
    if (await tooMany(`provider-file:${who.me.user.id}`, 60, 60)) return answer('slow');
    const list = (await req.formData()).getAll('file').filter((x): x is File => x instanceof File && x.size > 0); if (!list.length) return answer('none'); if (list.length > 10) return answer('count');
    const [have] = await db().select({ n: count() }).from(providerFiles).where(eq(providerFiles.requestId, id)); if (have.n + list.length > 40) return answer('count');
    const ready: { name: string; mime: string; data: Buffer }[] = [];
    for (const x of list) {
      if (x.size > MAX_FILE) return answer('size'); let data: Buffer = Buffer.from(await x.arrayBuffer()); let name = safeName(x.name), mime = fileType(name, data);
      if (!mime || !(mime === 'application/pdf' || mime.startsWith('image/'))) return answer('type');
      // Pictures are drawn again from their pixels, so nothing hidden in them is kept.
      if (mime.startsWith('image/')) try { data = await sharp(data, { limitInputPixels: 50_000_000 }).rotate().resize(2600, 2600, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer(); mime = 'image/jpeg'; name = name.replace(/\.\w+$/, '.jpg'); } catch { return answer('type'); }
      else if (await scanFile(data) === 'infected') return answer('infected');
      ready.push({ name, mime, data });
    }
    await db().transaction(async (tx) => {
      for (const x of ready) { const [f] = await tx.insert(providerFiles).values({ kind: 'file', providerId: r.providerId, requestId: id, title: `${r.title}: ${x.name}`.slice(0, 300), name: x.name, mime: x.mime, size: x.data.length, shared: true, uploadedBy: who.me.user.id }).returning(); await tx.insert(providerFileData).values({ fileId: f.id, data: x.data }); }
      await audit({ actorId: who.me.user.id, action: 'file.added', subjectId: r.providerId, detail: { files: ready.map((x) => x.name), course: r.title } }, tx);
    });
    if (!who.staff && r.state === 'papers') after(() => tellStaff('staffCourse', ['administration'], `/staff/course-requests/${id}`));
    return answer('ok');
  } catch (e) { console.error('Could not store documents:', e instanceof Error ? e.message.slice(0, 200) : 'unknown error'); return answer('failed'); }
}
