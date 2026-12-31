import 'server-only';
import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import sharp from 'sharp';
import type { Certificate } from './certificates';
import { site } from './site';

const root = process.cwd();
// The site's own typeface (IBM Plex Sans and Plex Sans Arabic, SIL Open Font License) in the format the PDF library needs.
const face = (set: string, weight: number) => join(root, 'assets/fonts', `${set}-${weight}.ttf`);
const NAVY = '#1a205f', RED = '#b30f16', MUTED = '#565b78';
let seal: Promise<Buffer> | undefined;
const sealPng = () => (seal ??= sharp(join(root, 'public/brand/seal.webp')).resize(480).png().toBuffer().catch((e) => { seal = undefined; throw e; }));

type Doc = InstanceType<typeof PDFDocument>;
type Weight = 400 | 600 | 700;
const isArabic = (c: string) => /[\p{Script=Arabic}،]/u.test(c);
const mirror: Record<string, string> = { '(': ')', ')': '(' };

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
  return runs.flatMap((r) => (r.kind === 'L' ? [r.text] : (r.text.match(/[\p{Script=Arabic}\p{M}،]+|[^\p{Script=Arabic}\p{M}،]/gu) ?? []).reverse().map((t) => mirror[t] ?? t)));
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
const width = (doc: Doc, text: string, weight: Weight, size: number) => pieces(doc, text, weight, size).reduce((n, p) => n + p.width, 0);

/** Writes on one line, or on a few when `lines` allows, and makes the letters smaller until they fit. Returns the y below. */
function write(doc: Doc, text: string, x: number, y: number, o: { size: number; weight?: Weight; color?: string; max: number; lines?: number; right?: boolean }) {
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
const day = (v: string) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${v}T00:00:00Z`));

/** One page for each certificate. */
export async function certificatePdf(list: Certificate[], logo?: Buffer | null) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, autoFirstPage: false, info: { Title: list.length === 1 ? `Certificate ${list[0].number}` : 'Certificates', Author: site.legalName } });
  const chunks: Buffer[] = []; doc.on('data', (c: Buffer) => chunks.push(c));
  const finished = new Promise<Buffer>((ok, bad) => { doc.on('end', () => ok(Buffer.concat(chunks))); doc.on('error', bad); });
  for (const set of ['latin', 'latin-ext', 'vietnamese', 'arabic']) for (const w of [400, 600, 700]) doc.registerFont(`${set}-${w}`, face(set, w));
  // Opened once, so each picture is stored once however many pages use it.
  const open = (b: Buffer) => (doc as unknown as { openImage(b: Buffer): Buffer }).openImage(b);
  const mark = open(await sealPng()); const theirs = logo ? open(logo) : null;
  const L = 74, R = 768, host = new URL(site.url).host;
  for (const c of list) {
    doc.addPage();
    doc.lineWidth(2.2).strokeColor(NAVY).rect(28, 28, 786, 539).stroke();
    doc.lineWidth(0.6).strokeColor(RED).rect(34, 34, 774, 527).stroke();
    doc.image(mark, L, 58, { width: 92 });
    if (theirs) doc.image(theirs, R - 150, 62, { fit: [150, 78], align: 'right', valign: 'center' });
    write(doc, 'Certificate of completion', L, 168, { size: 34, weight: 700, max: 600 });
    write(doc, 'This certifies that', L, 226, { size: 13, color: MUTED, max: 400 });
    write(doc, c.learner, L, 243, { size: 29, weight: 700, color: RED, max: R - L });
    doc.lineWidth(0.8).strokeColor(NAVY).moveTo(L, 295).lineTo(R, 295).stroke();
    write(doc, 'completed the accredited CPD activity', L, 306, { size: 13, color: MUTED, max: 400 });
    const y = write(doc, c.title, L, 326, { size: 20, weight: 600, max: R - L, lines: 2 });
    write(doc, `delivered by ${c.provider}`, L, y + 3, { size: 13, max: R - L });
    const facts: [string, string][] = [...(c.hours ? [['CPD hours', String(Number(c.hours))] as [string, string]] : []), ['Completed on', day(c.completedOn)], ['Issued on', day(c.issuedOn)], ['Accreditation reference', c.reference]];
    let at = L; const share = (k: string) => (k === 'CPD hours' ? 0.6 : k.startsWith('Acc') ? 1.55 : 1); const unit = (R - L - 125) / facts.reduce((n, [k]) => n + share(k), 0);
    for (const [k, v] of facts) { const max = unit * share(k) - 12; write(doc, k, at, 420, { size: 9.5, color: MUTED, max }); write(doc, v, at, 434, { size: 12, weight: 600, max }); at += max + 12; }
    write(doc, `Certificate ${c.number}`, L, 478, { size: 11, weight: 600, max: 500 });
    write(doc, `Check it by scanning the code, or at ${host}/en/verify.`, L, 494, { size: 9.5, color: MUTED, max: 540 });
    write(doc, `${site.legalName} is an independent private accreditation body, registered company ${site.companyNumber}. This certificate is not an academic or regulated qualification, or a licence to practise.`, L, 512, { size: 8.5, color: MUTED, max: 540, lines: 2 });
    // Drawn as shapes, so it stays sharp at any print size.
    const code = QRCode.create(`${site.url}/en/verify/${c.number}`, { errorCorrectionLevel: 'M' }).modules; const side = 100, cell = side / code.size;
    doc.fillColor('#000');
    for (let r = 0; r < code.size; r++) for (let k = 0; k < code.size; k++) if (code.get(r, k)) doc.rect(R - side + k * cell, 440 + r * cell, cell + 0.05, cell + 0.05);
    doc.fill();
  }
  doc.end();
  return finished;
}
