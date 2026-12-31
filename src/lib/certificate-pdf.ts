import 'server-only';
import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import sharp from 'sharp';
import type { Certificate } from './certificates';
import { drawDesign, parseDesign } from './design';
import { site } from './site';

const root = process.cwd();
// The site's own typeface (IBM Plex Sans and Plex Sans Arabic, SIL Open Font License) in the format the PDF library needs.
const face = (set: string, weight: number) => join(root, 'assets/fonts', `${set}-${weight}.ttf`);
export const NAVY = '#1a205f', RED = '#b30f16', MUTED = '#565b78';
let seal: Promise<Buffer> | undefined;
export const sealPng = () => (seal ??= sharp(join(root, 'public/brand/seal.webp')).resize(480).png().toBuffer().catch((e) => { seal = undefined; throw e; }));

export type Doc = InstanceType<typeof PDFDocument>;
type Weight = 400 | 600 | 700;
const isArabic = (c: string) => /[\p{Script=Arabic}،؛؟]/u.test(c);
const mirror: Record<string, string> = { '(': ')', ')': '(', '«': '»', '»': '«' };

/** Puts mixed Arabic and Latin writing into the order it is seen in, left to right. */
export function visual(text: string) {
  const chars = [...text]; const base = isArabic(chars.find((c) => /\p{L}/u.test(c)) ?? 'a') ? 'A' : 'L';
  const digit = (i: number) => /\d/.test(chars[i] ?? '') || (/[.,:/]/.test(chars[i] ?? '') && /\d/.test(chars[i - 1] ?? '') && /\d/.test(chars[i + 1] ?? ''));
  // `kinds` is the direction of each character, `sides` what it counts as for the spaces and brackets next to it:
  // a number after Arabic reads left to right but belongs to the Arabic around it.
  const kinds: string[] = [], sides: string[] = []; let letter = base;
  chars.forEach((c, i) => {
    if (digit(i)) { kinds[i] = 'L'; sides[i] = letter; } else if (/\p{M}/u.test(c)) kinds[i] = sides[i] = letter;
    else if (isArabic(c) || /\p{L}/u.test(c)) kinds[i] = sides[i] = letter = isArabic(c) ? 'A' : 'L';
  });
  chars.forEach((_, i) => {
    if (kinds[i]) return;
    let j = i; while (j < chars.length && !sides[j]) j++;
    let k = i; while (k >= 0 && !sides[k]) k--;
    const before = sides[k] ?? base, next = sides[j] ?? base; kinds[i] = before === next ? before : base;
  });
  const runs: { kind: string; text: string }[] = [];
  chars.forEach((c, i) => { const r = runs.at(-1); if (r && r.kind === kinds[i]) r.text += c; else runs.push({ kind: kinds[i], text: c }); });
  if (base === 'A') runs.reverse();
  // Inside an Arabic stretch the words run right to left; the typeface joins the letters of each word.
  return runs.flatMap((r) => (r.kind === 'L' ? [r.text] : (r.text.match(/[\p{Script=Arabic}\p{M}،؛؟]+|[^\p{Script=Arabic}\p{M}،؛؟]/gu) ?? []).reverse().map((t) => mirror[t] ?? t)));
}

function pieces(doc: Doc, text: string, weight: Weight, size: number) {
  const has = (set: string, c: string) => { doc.font(`${set}-${weight}`); return (doc as unknown as { _font: { font: { hasGlyphForCodePoint(n: number): boolean } } })._font.font.hasGlyphForCodePoint(c.codePointAt(0)!); };
  const out: { set: string; text: string; width: number }[] = [];
  for (const part of visual(text)) {
    if (isArabic(part)) { out.push({ set: 'arabic', text: part, width: 0 }); continue; }
    for (const c of part) {
      const plain = c.normalize('NFD').replace(/\p{M}/gu, '');
      const set = ['latin', 'latin-ext', 'vietnamese'].find((s) => has(s, c)) ?? 'latin'; const shown = has(set, c) ? c : plain;
      const l = out.at(-1); if (l && l.set === set) l.text += shown; else out.push({ set, text: shown, width: 0 });
    }
  }
  for (const p of out) p.width = doc.font(`${p.set}-${weight}`).fontSize(size).widthOfString(p.text);
  return out;
}
export const textWidth = (doc: Doc, text: string, weight: Weight, size: number) => width(doc, text, weight, size);
const width = (doc: Doc, text: string, weight: Weight, size: number) => pieces(doc, text, weight, size).reduce((n, p) => n + p.width, 0);

/** Writes on one line, or on a few when `lines` allows, and makes the letters smaller until they fit. Returns the y below. */
export function write(doc: Doc, text: string, x: number, y: number, o: { size: number; weight?: Weight; color?: string; max: number; lines?: number; right?: boolean }) {
  const weight = o.weight ?? 400; let size = o.size; let rows: string[];
  for (;;) {
    rows = [''];
    for (const word of text.split(' ')) { const next = rows.at(-1) ? `${rows.at(-1)} ${word}` : word; if (width(doc, next, weight, size) <= o.max || !rows.at(-1)) rows[rows.length - 1] = next; else rows.push(word); }
    if ((rows.length <= (o.lines ?? 1) && rows.every((r) => width(doc, r, weight, size) <= o.max)) || size <= 7) break;
    size -= 0.5;
  }
  // The typefaces sit on one shared line, although each has its own height.
  const up = (doc.font(`latin-${weight}`) as unknown as { _font: { ascender: number } })._font.ascender / 1000 * size;
  doc.fillColor(o.color ?? NAVY);
  for (const row of rows) {
    const parts = pieces(doc, row, weight, size); let at = o.right ? x + o.max - parts.reduce((n, p) => n + p.width, 0) : x;
    for (const p of parts) { doc.font(`${p.set}-${weight}`).fontSize(size).text(p.text, at, y + up, { lineBreak: false, baseline: 'alphabetic' }); at += p.width; }
    y += size * 1.35;
  }
  return y;
}
export const addFaces = (doc: Doc) => { for (const set of ['latin', 'latin-ext', 'vietnamese', 'arabic']) for (const w of [400, 600, 700]) doc.registerFont(`${set}-${w}`, face(set, w)); };
/** A QR code drawn as shapes, so it stays sharp at any print size. */
export function drawCode(doc: Doc, address: string, x: number, y: number, side: number) {
  const code = QRCode.create(address, { errorCorrectionLevel: 'M' }).modules; const cell = side / code.size;
  doc.fillColor('#000');
  for (let r = 0; r < code.size; r++) for (let k = 0; k < code.size; k++) if (code.get(r, k)) doc.rect(x + k * cell, y + r * cell, cell + 0.05, cell + 0.05);
  doc.fill();
}
export const day = (v: string) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${v}T00:00:00Z`));

/** "3 to 7 March 2026", without repeating a month or a year that is the same. */
export function trainingDates(a: string, b: string) {
  const [from, to] = [day(a), day(b)]; const [d, m, y] = from.split(' '), [, m2, y2] = to.split(' ');
  return y !== y2 ? `${from} to ${to}` : m !== m2 ? `${d} ${m} to ${to}` : `${d} to ${to}`;
}

/** One page for each certificate. */
export async function certificatePdf(list: Certificate[], logo?: Buffer | null, signatures = new Map<string, Buffer>(), sample = false, designs = new Map<string, string>()) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, autoFirstPage: false, info: { Title: list.length === 1 ? `Certificate ${list[0].number}` : 'Certificates', Author: site.legalName } });
  const chunks: Buffer[] = []; doc.on('data', (c: Buffer) => chunks.push(c));
  const finished = new Promise<Buffer>((ok, bad) => { doc.on('end', () => ok(Buffer.concat(chunks))); doc.on('error', bad); });
  addFaces(doc);
  // Opened once, so each picture is stored once however many pages use it.
  const open = (b: Buffer) => (doc as unknown as { openImage(b: Buffer): Buffer }).openImage(b);
  const mark = open(await sealPng()); const theirs = logo ? open(logo) : null;
  const signed = new Map([...signatures].map(([id, b]) => [id, open(b)]));
  const drawn = new Map([...designs].map(([k, html]) => [k, parseDesign(html)]));
  const L = 74, R = 768, host = new URL(site.url).host;
  for (const c of list) {
    doc.addPage();
    doc.lineWidth(2.2).strokeColor(NAVY).rect(28, 28, 786, 539).stroke();
    doc.lineWidth(0.6).strokeColor(RED).rect(34, 34, 774, 527).stroke();
    const x = c.extras ?? {}; const design = c.template ? drawn.get(c.template) : undefined; const more = !!c.extras || !!design;
    // With additions everything moves up a little to make room.
    const s = more ? { mark: 72, top: 50, head: [126, 28], intro: 166, name: [180, 26], line: 224, did: 231, title: [247, 18], facts: 384, foot: 499 } as const
      : { mark: 92, top: 58, head: [168, 34], intro: 226, name: [243, 29], line: 295, did: 306, title: [326, 20], facts: 420, foot: 478 } as const;
    if (design) {
      drawDesign(doc, design, { learner: c.learner, course: c.title, provider: `${c.provider}${x.partner ? `, jointly with ${x.partner}` : ''}`, trainers: x.trainers ? `${x.trainers.length > 1 ? 'Trainers' : 'Trainer'}: ${x.trainers.join(', ')}` : '', statement: x.statement ?? '', hours: c.hours ? String(Number(c.hours)) : '', date: day(c.completedOn), started: c.startedOn ? day(c.startedOn) : '', days: c.days ? String(c.days) : '', issued: day(c.issuedOn) }, theirs);
      const left = design.seal === 'left' ? 58 : design.seal === 'right' ? 703 - 3 : 421 - 36; doc.image(mark, left, 44, { width: 72 });
    } else {
    doc.image(mark, L, s.top, { width: s.mark });
    if (theirs) doc.image(theirs, R - 150, s.top + 4, { fit: [150, more ? 66 : 78], align: 'right', valign: 'center' });
    write(doc, 'Certificate of completion', L, s.head[0], { size: s.head[1], weight: 700, max: 600 });
    write(doc, 'This certifies that', L, s.intro, { size: more ? 12 : 13, color: MUTED, max: 400 });
    write(doc, c.learner, L, s.name[0], { size: s.name[1], weight: 700, color: RED, max: R - L });
    doc.lineWidth(0.8).strokeColor(NAVY).moveTo(L, s.line).lineTo(R, s.line).stroke();
    write(doc, 'completed the accredited CPD activity', L, s.did, { size: more ? 12 : 13, color: MUTED, max: 400 });
    let y = write(doc, c.title, L, s.title[0], { size: s.title[1], weight: 600, max: R - L, lines: 2 });
    y = write(doc, `delivered by ${c.provider}${x.partner ? `, jointly with ${x.partner}` : ''}`, L, y + (more ? 1 : 3), { size: more ? 12 : 13, max: R - L });
    if (x.trainers) y = write(doc, `${x.trainers.length > 1 ? 'Trainers' : 'Trainer'}: ${x.trainers.join(', ')}`, L, y + 2, { size: 11, max: R - L, lines: 2 });
    if (x.statement) write(doc, x.statement, L, y + 3, { size: 11, max: R - L, lines: 2 });
    }
    const facts: [string, string][] = [...(c.hours ? [['CPD hours', String(Number(c.hours))] as [string, string]] : []), ...(c.startedOn && c.startedOn !== c.completedOn ? [['Training dates', trainingDates(c.startedOn, c.completedOn)] as [string, string]] : [['Completed on', day(c.completedOn)] as [string, string]]), ...(c.days ? [['Days', String(c.days)] as [string, string]] : []), ['Issued on', day(c.issuedOn)], ['Accreditation reference', c.reference]];
    let at = L; const share = (k: string) => (k === 'CPD hours' ? 0.6 : k === 'Days' ? 0.4 : k === 'Training dates' ? 1.75 : k.startsWith('Acc') ? 1.55 : 1); const unit = (R - L - 125) / facts.reduce((n, [k]) => n + share(k), 0);
    for (const [k, v] of facts) { const max = unit * share(k) - 12; write(doc, k, at, s.facts, { size: more ? 8.5 : 9.5, color: MUTED, max }); write(doc, v, at, s.facts + (more ? 11 : 14), { size: more ? 11 : 12, weight: 600, max }); at += max + 12; }
    if (x.details) x.details.forEach(([k, v], i) => { const each = (R - L - 125) / 3; write(doc, k, L + i * each, s.facts + 29, { size: 8.5, color: MUTED, max: each - 12 }); write(doc, v, L + i * each, s.facts + 40, { size: 10, weight: 600, max: each - 12 }); });
    // Names and pen strokes stand on one line, clear of the code on the right.
    if (x.signers) x.signers.forEach((g, i) => {
      const each = (R - L - 125) / 3, left = L + i * each, rule = s.facts + 86; const pen = signed.get(g.id);
      if (pen) doc.image(pen, left, rule - 29, { fit: [each - 40, 28], valign: 'bottom' });
      doc.lineWidth(0.5).strokeColor(MUTED).moveTo(left, rule).lineTo(left + each - 20, rule).stroke();
      write(doc, g.name, left, rule + 2, { size: 8.5, weight: 600, max: each - 20 });
      if (g.role) write(doc, g.role, left, rule + 13, { size: 8, color: MUTED, max: each - 20 });
    });
    write(doc, sample ? 'Sample only. Not a certificate.' : `Certificate ${c.number}`, L, s.foot, { size: 11, weight: 600, max: 500 });
    if (!sample) write(doc, `Check it by scanning the code, or at ${host}/en/verify.`, L, s.foot + (more ? 14 : 16), { size: more ? 8.5 : 9.5, color: MUTED, max: 540 });
    write(doc, `${site.legalName} is an independent private accreditation body, registered company ${site.companyNumber}. This certificate is not an academic or regulated qualification, or a licence to practise.${c.extras ? ' Trainers, signatures and additional wording were supplied by the provider.' : ''}`, L, s.foot + (more ? 26 : 34), { size: more ? 8 : 8.5, color: MUTED, max: 540, lines: 2 });
    if (sample) { doc.save().rotate(-24, { origin: [421, 300] }).opacity(0.13); write(doc, 'SAMPLE', 190, 210, { size: 130, weight: 700, color: NAVY, max: 600 }); doc.restore(); continue; }
    drawCode(doc, `${site.url}/en/verify/${c.number}`, R - 100, 440, 100);
  }
  doc.end();
  return finished;
}
