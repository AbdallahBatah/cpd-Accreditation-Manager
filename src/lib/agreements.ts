import 'server-only';
import { createHash } from 'node:crypto';
import { and, eq, ilike, or } from 'drizzle-orm';
import PDFDocument from 'pdfkit';
import { likeText, pick } from '@/components/Filters';
import { agreements, agreementState, providers } from '@/db/schema';
import { isId } from './applications';
import { addFaces, day, MUTED, NAVY, RED, sealPng, textWidth, write } from './certificate-pdf';
import type { Asked } from './filters';
import type { T } from './i18n';
import { one } from './page';

export type Agreement = typeof agreements.$inferSelect;
const x = (en: string, ar: string): T => ({ en, ar });
export const agreementText: Record<Agreement['state'], T> = { sent: x('Waiting for signature', 'بانتظار التوقيع'), signed: x('Signed', 'موقّعة'), declined: x('Declined', 'مرفوضة'), cancelled: x('Cancelled', 'ملغاة') };
/** Shows later whether a single letter of what was signed has changed. */
export const fingerprint = (title: string, body: string) => createHash('sha256').update(`${title}\n\n${body}`, 'utf8').digest('hex');
export const fillText = (body: string, v: { company: string; number: string; date: string }) => body.replace(/\{\{\s*(company|number|date)\s*\}\}/gi, (_, k: string) => v[k.toLowerCase() as 'company' | 'number' | 'date']);
export function agreementFilter(s: Asked) {
  const f = { q: one(s.q).trim().slice(0, 80), state: one(s.state), provider: isId(one(s.provider)) ? one(s.provider) : '' }; const state = pick(f.state, agreementState.enumValues);
  return { f, where: and(f.q ? or(...[agreements.title, agreements.number, providers.name].map((c) => ilike(c, likeText(f.q)))) : undefined, state ? eq(agreements.state, state) : undefined, f.provider ? eq(agreements.providerId, f.provider) : undefined) };
}
const at = (d: Date) => `${new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'medium', timeZone: 'UTC' }).format(d)} UTC`;

/** The whole text over as many A4 pages as it needs, with the record of the signature at the end. */
export async function agreementPdf(a: Agreement, company: string, email: string | null) {
  const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true, info: { Title: `${a.number} ${a.title}`, Author: 'International CPD' } }); const chunks: Buffer[] = []; doc.on('data', (c: Buffer) => chunks.push(c)); const finished = new Promise<Buffer>((ok, bad) => { doc.on('end', () => ok(Buffer.concat(chunks))); doc.on('error', bad); }); addFaces(doc);
  const L = 56, W = 483, END = 770; const rtl = (t: string) => /[\u0600-\u06ff]/.test(t.replace(/[^\p{L}]/gu, '').slice(0, 40));
  doc.image(await sealPng(), L, 40, { width: 58 }); let y = write(doc, a.title, L + 74, 44, { size: 17, weight: 700, max: W - 74, lines: 3, right: rtl(a.title) }); write(doc, `${a.number}. Sent ${day(a.sentAt.toISOString().slice(0, 10))}. ${company}`, L + 74, y + 2, { size: 9, color: MUTED, max: W - 74 }); y = Math.max(y + 30, 118);
  const line = (t: string, size: number, right: boolean) => { if (y + size * 1.5 > END) { doc.addPage(); y = 56; } write(doc, t, L, y, { size, max: W + 4, lines: 1, right }); y += size * 1.5; };
  for (const para of a.body.replace(/\r/g, '').split('\n')) {
    if (!para.trim()) { y += 7; continue; } const right = rtl(para); let now = '';
    for (let word of para.trim().split(/\s+/)) {
      while (textWidth(doc, word, 400, 10) > W) { let n = word.length; while (textWidth(doc, word.slice(0, n), 400, 10) > W) n--; if (now) { line(now, 10, right); now = ''; } line(word.slice(0, n), 10, right); word = word.slice(n); }
      const next = now ? `${now} ${word}` : word; if (textWidth(doc, next, 400, 10) > W) { line(now, 10, right); now = word; } else now = next;
    }
    if (now) line(now, 10, right); y += 4;
  }
  if (a.state !== 'sent') {
    if (y > 560) { doc.addPage(); y = 56; } y += 18; doc.lineWidth(1.2).strokeColor(NAVY).moveTo(L, y).lineTo(L + W, y).stroke(); y += 12;
    y = write(doc, a.state === 'signed' ? 'Signed electronically' : a.state === 'declined' ? 'Declined' : 'Cancelled', L, y, { size: 13, weight: 700, max: W, color: a.state === 'signed' ? NAVY : RED }) + 6;
    if (a.signature) { doc.image(a.signature, L, y, { fit: [190, 70] }); y += 78; }
    for (const [k, v] of [['Name', a.signedName], ['Position', a.signedRole], ['Company', company], ['Account', email], ['Time', a.closedAt && at(a.closedAt)], ['Reason', a.reason], ['SHA-256 of the title and text', a.fingerprint]] as const) if (v) { write(doc, k, L, y, { size: 8.5, color: MUTED, max: 150 }); y = Math.max(write(doc, v, L + 155, y, { size: 9, max: W - 155, lines: 2 }), y + 13) + 3; }
  }
  const { count } = doc.bufferedPageRange(); for (let n = 0; n < count; n++) { doc.switchToPage(n); write(doc, `${a.number}, page ${n + 1} of ${count}`, L, 805, { size: 8, color: MUTED, max: W }); }
  doc.end(); return finished;
}
