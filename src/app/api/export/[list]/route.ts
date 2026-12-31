import { current } from '@/lib/access';
import { plain } from '@/lib/certificate-access';
import { makers, noteExport } from '@/lib/exports';
import { asLang } from '@/lib/i18n';
import { stamp } from '@/lib/stamp';
import { tablePdf, xlsx } from '@/lib/table-files';

export const maxDuration = 60;
/** Every list checks for itself who is asking, in the same way as the page it belongs to. */
export async function GET(req: Request, { params }: { params: Promise<{ list: string }> }) {
  const { list } = await params; const q = Object.fromEntries(new URL(req.url).searchParams); const lang = asLang(q.lang ?? 'en'); const make = Object.hasOwn(makers, list) ? makers[list] : null;
  if (!make || !['xlsx', 'pdf'].includes(q.format)) return plain(404, 'Not found');
  const sheets = await make(lang, q);
  await noteExport(list, q.format, (await current())?.user.id ?? null, sheets.sections.reduce((n, s) => n + s.rows.length, 0));
  const made = lang === 'ar' ? `أُنشئ في ${stamp(new Date(), lang)}` : `Made on ${stamp(new Date(), lang)}`;
  const file = q.format === 'xlsx' ? xlsx(sheets, lang) : await tablePdf(sheets, lang, made);
  return new Response(new Uint8Array(file), { headers: { 'content-type': q.format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="icpd-${list}-${new Date().toISOString().slice(0, 10)}.${q.format}"`, 'content-length': String(file.length), 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
}
