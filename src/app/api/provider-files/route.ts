import { and, count, eq, isNull } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { db } from '@/db';
import { providerFileData, providerFiles, providers, providerSignatures } from '@/db/schema';
import { isId } from '@/lib/applications';
import { audit } from '@/lib/audit';
import { providerAccess, sameSite } from '@/lib/certificate-access';
import { drawable } from '@/lib/certificate-extras';
import { inkOnly } from '@/lib/ink';
import { fileType, MAX_FILE, safeName } from '@/lib/file-types';
import { asLang } from '@/lib/i18n';
import { scanFile } from '@/lib/scan';
import { tooMany } from '@/lib/throttle';

const MAX_LOGO = 2 * 1024 * 1024;
const MAX_ALL = 25 * 1024 * 1024, MAX_COUNT = 10;
type Outcome = 'ok' | 'waiting' | 'size' | 'type' | 'none' | 'slow' | 'refused' | 'infected' | 'failed' | 'name' | 'ink' | 'many' | 'count';

/** Receives a provider's logo, a signed agreement or a library document. */
export async function POST(req: Request) {
  if (!sameSite(req)) return new Response(null, { status: 403 });
  const q = new URL(req.url).searchParams; const lang = asLang(q.get('lang') ?? '');
  const kind = (['logo', 'agreement', 'resource', 'signature', 'file'] as const).find((k) => k === q.get('kind')); const asked = q.get('provider') ?? '';
  const answer = (o: Outcome, page = `/${lang}`) => new NextResponse(null, { status: 303, headers: { location: `${page}?upload=${o}#files` } });
  let page = `/${lang}`;
  try {
    const who = await providerAccess(isId(asked) ? asked : null);
    if (!who || !kind || (!who.staff && ((kind !== 'logo' && kind !== 'signature') || !['owner', 'editor'].includes(who.role)))) return answer('refused');
    const providerId = kind === 'resource' ? null : who.staff ? asked : who.provider.id;
    page = !who.staff ? `/${lang}/account/library` : kind === 'resource' ? `/${lang}/staff/library` : `/${lang}/staff/providers/${asked}`;
    if (who.staff && kind !== 'resource' && !(isId(asked) && (await db().select({ id: providers.id }).from(providers).where(eq(providers.id, asked))).length)) return answer('refused');
    const most = kind === 'logo' || kind === 'signature' ? MAX_LOGO : kind === 'file' ? MAX_ALL : MAX_FILE; const length = Number(req.headers.get('content-length'));
    if (!length || length > most + 20_000) return answer(kind === 'file' ? 'count' : 'size', page);
    if (await tooMany(`provider-file:${who.me.user.id}`, 60, 60)) return answer('slow', page);
    const form = await req.formData(); const file = form.get('file'); const said = (k: string, n: number) => { const v = form.get(k); return typeof v === 'string' ? v.trim().slice(0, n) : ''; };
    if (kind === 'signature') {
      const tidy = (v: string) => v.normalize('NFC').replace(/\s+/g, ' ').trim(); const name = tidy(said('name', 45)), role = tidy(said('role', 45));
      if (!drawable(name) || (role && !drawable(role))) return answer('name', page);
      let data: Buffer | null = null;
      if (file instanceof File && file.size) {
        if (file.size > most) return answer('size', page);
        const original = Buffer.from(await file.arrayBuffer());
        if (!fileType(safeName(file.name), original)?.startsWith('image/')) return answer('type', page);
        data = await inkOnly(original).catch(() => null);
        if (!data) return answer('ink', page);
      }
      const kept = await db().transaction(async (tx) => {
        await tx.select({ id: providers.id }).from(providers).where(eq(providers.id, providerId!)).for('update');
        const [have] = await tx.select({ n: count() }).from(providerSignatures).where(and(eq(providerSignatures.providerId, providerId!), isNull(providerSignatures.removedAt)));
        if (have.n >= 20) return false;
        await tx.insert(providerSignatures).values({ providerId: providerId!, name, role: role || null, data, addedBy: who.me.user.id });
        await audit({ actorId: who.me.user.id, action: 'signature.added', subjectId: providerId!, detail: { name } }, tx);
        return true;
      });
      return answer(kept ? 'ok' : 'many', page);
    }
    if (kind === 'file') {
      const list = form.getAll('file').filter((x): x is File => x instanceof File && x.size > 0); const title = said('title', 200);
      if (!list.length) return answer('none', page);
      if (list.length > MAX_COUNT) return answer('count', page);
      // All of them are checked before any is kept.
      const ready: { name: string; mime: string; data: Buffer }[] = [];
      for (const x of list) {
        if (x.size > MAX_FILE) return answer('size', page);
        const data = Buffer.from(await x.arrayBuffer()), name = safeName(x.name), mime = fileType(name, data);
        if (!mime) return answer('type', page);
        if (await scanFile(data) === 'infected') return answer('infected', page);
        ready.push({ name, mime, data });
      }
      await db().transaction(async (tx) => {
        for (const x of ready) {
          const [f] = await tx.insert(providerFiles).values({ kind, providerId, title: title ? (ready.length > 1 ? `${title}: ${x.name}` : title) : x.name, name: x.name, mime: x.mime, size: x.data.length, shared: form.get('shared') === 'on', uploadedBy: who.me.user.id }).returning();
          await tx.insert(providerFileData).values({ fileId: f.id, data: x.data });
        }
        await audit({ actorId: who.me.user.id, action: 'file.added', subjectId: providerId, detail: { files: ready.map((x) => x.name) } }, tx);
      });
      return answer('ok', page);
    }
    if (!(file instanceof File) || !file.size) return answer('none', page);
    if (file.size > most) return answer('size', page);
    let data: Buffer = Buffer.from(await file.arrayBuffer()); const name = safeName(file.name); let mime = fileType(name, data);
    if (!mime || (kind === 'logo' && !mime.startsWith('image/'))) return answer('type', page);
    if (kind === 'logo') {
      // Drawn again from its pixels, so nothing hidden in the original file is kept.
      try { data = await sharp(data, { limitInputPixels: 16_000_000 }).rotate().resize(900, 900, { fit: 'inside', withoutEnlargement: true }).png().toBuffer(); mime = 'image/png'; } catch { return answer('type', page); }
    } else if (await scanFile(data) === 'infected') return answer('infected', page);
    const approved = kind !== 'logo' || who.staff;
    await db().transaction(async (tx) => {
      // A new logo takes the place of the one before it in the same state.
      if (kind === 'logo') await tx.delete(providerFiles).where(and(eq(providerFiles.kind, 'logo'), eq(providerFiles.providerId, providerId!), eq(providerFiles.approved, approved)));
      const [f] = await tx.insert(providerFiles).values({ kind, providerId, title: said('title', 200) || name, titleAr: said('titleAr', 200) || null, description: said('description', 500) || null, name: kind === 'logo' ? 'logo.png' : name, mime: mime!, size: data.length, approved, uploadedBy: who.me.user.id }).returning();
      await tx.insert(providerFileData).values({ fileId: f.id, data });
      await audit({ actorId: who.me.user.id, action: kind === 'logo' ? 'logo.added' : kind === 'resource' ? 'library.added' : 'agreement.added', subjectId: providerId ?? f.id, detail: kind === 'logo' ? {} : { title: f.title } }, tx);
    });
    return answer(approved ? 'ok' : 'waiting', page);
  } catch (e) {
    console.error('Could not store a file:', e instanceof Error ? e.message.slice(0, 200) : 'unknown error');
    return answer('failed', page);
  }
}
