import sharp from 'sharp';
import { sealPng } from '@/lib/certificate-pdf';
import { findProvider, findRecord } from '@/lib/records';
import { db } from '@/db';
import { providers } from '@/db/schema';
import { eq } from 'drizzle-orm';

let seal: Promise<string> | undefined;
const mark = () => (seal ??= sealPng().then((b) => sharp(b).resize(168).png({ palette: true }).toBuffer()).then((b) => b.toString('base64')).catch((e) => { seal = undefined; throw e; }));
const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const day = (v: string) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${v}T00:00:00Z`));

/** The badge a provider puts on its own website. It is drawn from the register each time, so it changes by itself when the accreditation ends. */
export async function GET(_: Request, { params }: { params: Promise<{ number: string }> }) {
  const number = decodeURIComponent((await params).number); const p = await findProvider(number); const c = p ? null : await findRecord(number);
  const kind = p ? (await db().select({ k: providers.kind }).from(providers).where(eq(providers.number, p.number)))[0]?.k : null;
  const live = p ? p.status === 'active' && !p.paused : c?.status === 'active'; const until = p?.until ?? c?.expiresOn; const id = p?.number ?? c?.reference;
  const title = live ? (p ? (kind === 'individual' ? 'CPD accredited trainer' : 'CPD accredited provider') : 'CPD accredited course') : 'Accreditation not current';
  const line = live ? `Valid until ${day(until!)}` : id ? 'Do not rely on this badge' : 'Number not found';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="100" viewBox="0 0 320 100" role="img" aria-label="${esc(`International CPD. ${title}. ${id ?? ''}. ${line}`)}"><rect x="1" y="1" width="318" height="98" rx="6" fill="#fff" stroke="${live ? '#1a205f' : '#8b8fa8'}" stroke-width="2"/><image x="10" y="10" width="80" height="80"${live ? '' : ' opacity=".25"'} href="data:image/png;base64,${await mark()}"/><g font-family="Arial,Helvetica,sans-serif" fill="${live ? '#1a205f' : '#565b7e'}"><text x="102" y="28" font-size="12">International CPD</text><text x="102" y="49" font-size="16.5" font-weight="700">${title}</text>${id ? `<text x="102" y="68" font-size="12.500">${esc(id)}</text>` : ''}<text x="102" y="86" font-size="12" fill="${live ? '#1d6b3c' : '#b30f16'}" font-weight="700">${line}</text></g></svg>`;
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'public, max-age=300, must-revalidate', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; img-src data:; style-src 'unsafe-inline'", 'cross-origin-resource-policy': 'cross-origin', 'access-control-allow-origin': '*' } });
}
