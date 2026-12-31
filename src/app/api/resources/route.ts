import { and, eq, isNull } from 'drizzle-orm';
import { after, NextResponse } from 'next/server';
import sharp from 'sharp';
import { readFileName } from '@/content/resource-list';
import { db } from '@/db';
import { providerFileData, providerFiles, resourceItems, resources } from '@/db/schema';
import { isId } from '@/lib/applications';
import { audit } from '@/lib/audit';
import { providerAccess, sameSite } from '@/lib/certificate-access';
import { fileType, MAX_FILE, safeName } from '@/lib/file-types';
import { asLang } from '@/lib/i18n';
import { tellStaff } from '@/lib/mail';
import { resourcesFor } from '@/lib/resources';
import { scanFile } from '@/lib/scan';
import { tooMany } from '@/lib/throttle';

/** Staff add the files of the library here, one or many. Providers send back what they filled in. */
export async function POST(req: Request) {
  if (!sameSite(req)) return new Response(null, { status: 403 });
  const q = new URL(req.url).searchParams; const lang = asLang(q.get('lang') ?? ''), id = q.get('id') ?? '', side = q.get('side') === 'ar' ? 'ar' : 'en'; let page = `/${lang}`, extra = '';
  const answer = (o: string) => new NextResponse(null, { status: 303, headers: { location: `${page}?upload=${o}${extra}` } });
  try {
    const who = await providerAccess(null); if (!who || (!who.staff && !['owner', 'editor'].includes(who.role))) return answer('refused');
    page = who.staff ? `/${lang}/staff/library${isId(id) ? `/${id}` : ''}` : `/${lang}/account/resources`;
    const length = Number(req.headers.get('content-length')); if (!length || length > 25 * 1024 * 1024 + 20_000) return answer('count');
    if (await tooMany(`provider-file:${who.me.user.id}`, 60, 60)) return answer('slow');
    const list = (await req.formData()).getAll('file').filter((x): x is File => x instanceof File && x.size > 0); if (!list.length) return answer('none'); if (list.length > (id ? 1 : 80)) return answer('count');
    const ready: { name: string; mime: string; data: Buffer }[] = [];
    for (const x of list) {
      if (x.size > MAX_FILE) return answer('size'); let data: Buffer = Buffer.from(await x.arrayBuffer()); let name = safeName(x.name), mime = fileType(name, data); if (!mime) return answer('type');
      // Providers may return Word and Excel files without macros, PDF and pictures. Pictures are drawn again.
      if (!who.staff && !/\.(pdf|docx|xlsx|png|jpe?g)$/i.test(name)) return answer('type');
      if (!who.staff && mime.startsWith('image/')) try { data = await sharp(data, { limitInputPixels: 50_000_000 }).rotate().resize(2600, 2600, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer(); mime = 'image/jpeg'; name = name.replace(/\.\w+$/, '.jpg'); } catch { return answer('type'); }
      else if (await scanFile(data) === 'infected') return answer('infected'); ready.push({ name, mime, data });
    }
    if (!who.staff) {
      const x = isId(id) ? (await resourcesFor(who.provider)).find(({ r }) => r.id === id && r.use !== 'read') : undefined; if (!x || x.item?.state === 'accepted') return answer('refused');
      await db().transaction(async (tx) => {
        const [f] = await tx.insert(providerFiles).values({ kind: 'file', providerId: who.provider.id, title: x.r.title, titleAr: x.r.titleAr, name: ready[0].name, mime: ready[0].mime, size: ready[0].data.length, shared: true, uploadedBy: who.me.user.id }).returning(); await tx.insert(providerFileData).values({ fileId: f.id, data: ready[0].data });
        const set = { state: 'returned' as const, fileId: f.id, returnedAt: new Date(), returnedBy: who.me.user.id }; await tx.insert(resourceItems).values({ resourceId: id, providerId: who.provider.id, ...set }).onConflictDoUpdate({ target: [resourceItems.resourceId, resourceItems.providerId], set });
        await audit({ actorId: who.me.user.id, action: 'library.returned', subjectId: who.provider.id, detail: { title: x.r.title } }, tx);
      });
      after(() => tellStaff('staffPapers', 'full', '/staff/library/returned?state=returned')); return answer('ok');
    }
    let matched = 0;
    await db().transaction(async (tx) => {
      for (const x of ready) {
        const [f] = await tx.insert(providerFiles).values({ kind: 'resource', title: x.name, name: x.name, mime: x.mime, size: x.data.length, uploadedBy: who.me.user.id }).returning(); await tx.insert(providerFileData).values({ fileId: f.id, data: x.data });
        const read = readFileName(x.name); const [r] = await tx.select().from(resources).where(isId(id) ? eq(resources.id, id) : read.code ? eq(resources.code, read.code) : eq(resources.fileId, f.id)).limit(1); const at = isId(id) ? side : read.side;
        if (!r) { await tx.insert(resources).values({ title: x.name.replace(/\.\w+$/, ''), code: read.code, [at === 'ar' ? 'fileArId' : 'fileId']: f.id }); continue; }
        matched++; const old = at === 'ar' ? r.fileArId : r.fileId; await tx.update(resources).set({ [at === 'ar' ? 'fileArId' : 'fileId']: f.id, changedAt: new Date() }).where(eq(resources.id, r.id)); if (old) await tx.delete(providerFiles).where(and(eq(providerFiles.id, old), isNull(providerFiles.providerId)));
      }
      await audit({ actorId: who.me.user.id, action: 'library.added', subjectId: isId(id) ? id : 'files', detail: { files: ready.map((x) => x.name) } }, tx);
    });
    if (!isId(id)) extra = `&matched=${matched}&new=${ready.length - matched}`; return answer('ok');
  } catch (e) { console.error('Could not store a library file:', e instanceof Error ? e.message.slice(0, 200) : 'unknown error'); return answer('failed'); }
}
