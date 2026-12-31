import 'server-only';
import { crc32, deflateRawSync } from 'node:zlib';
import PDFDocument from 'pdfkit';
import { addFaces, MUTED, NAVY, sealPng, write } from './certificate-pdf';
import type { Lang } from './i18n';
import { site } from './site';

/** `weight` is how wide a column is next to the others. Amounts and numbers stay numbers in Excel. */
export type Column = { label: string; kind?: 'text' | 'number' | 'amount' | 'date'; weight?: number };
export type Cell = string | number | null | undefined;
export type Section = { title: string; columns: Column[]; rows: Cell[][] };
export type Sheets = { title: string; sections: Section[] };

const esc = (v: string) => v.replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const letter = (n: number) => (n > 25 ? String.fromCharCode(64 + Math.floor(n / 26)) : '') + String.fromCharCode(65 + (n % 26));
const serial = (d: string) => Math.round(Date.parse(`${d}T00:00:00Z`) / 86_400_000) + 25569;

function zip(files: [string, string][]) {
  const parts: Buffer[] = [], list: Buffer[] = []; let at = 0;
  for (const [name, text] of files) {
    const raw = Buffer.from(text), data = deflateRawSync(raw), n = Buffer.from(name), crc = crc32(raw); const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(8, 8); head.writeUInt16LE(0x21, 12); head.writeUInt32LE(crc, 14); head.writeUInt32LE(data.length, 18); head.writeUInt32LE(raw.length, 22); head.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); head.copy(c, 6, 4, 30); c.writeUInt32LE(at, 42);
    parts.push(head, n, data); list.push(c, n); at += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(list); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, dir, end]);
}

/** An Excel workbook with one sheet for each section. Text is stored as text, so nothing typed by a client can run as a formula. */
export function xlsx({ sections }: Sheets, lang: Lang) {
  const used = new Set<string>(); const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const names = sections.map((s, i) => { let n = [...s.title.replace(/[\\/?*[\]:']/g, ' ').trim()].slice(0, 28).join('') || `Sheet ${i + 1}`; if (used.has(n.toLowerCase())) n = `${n} ${i + 1}`; used.add(n.toLowerCase()); return n; });
  const sheet = (s: Section) => {
    const cell = (v: Cell, r: number, c: number) => {
      const ref = `${letter(c)}${r}`; const kind = s.columns[c].kind;
      if (v === null || v === undefined || v === '') return '';
      if (typeof v === 'number') return `<c r="${ref}" s="${kind === 'amount' ? 3 : 0}"><v>${v}</v></c>`;
      if (kind === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return `<c r="${ref}" s="2"><v>${serial(v)}</v></c>`;
      return `<c r="${ref}" t="inlineStr" s="4"><is><t xml:space="preserve">${esc(v.slice(0, 32_000))}</t></is></c>`;
    };
    const head = s.columns.map((c, i) => `<c r="${letter(i)}1" t="inlineStr" s="1"><is><t>${esc(c.label)}</t></is></c>`).join('');
    const rows = s.rows.map((row, i) => `<row r="${i + 2}">${row.map((v, c) => cell(v, i + 2, c)).join('')}</row>`).join('');
    return `${xml}<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"${lang === 'ar' ? ' rightToLeft="1"' : ''}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${s.columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.round((c.weight ?? 1) * 17)}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${head}</row>${rows}</sheetData>${s.rows.length ? `<autoFilter ref="A1:${letter(s.columns.length - 1)}${s.rows.length + 1}"/>` : ''}</worksheet>`;
  };
  return zip([
    ['[Content_Types].xml', `${xml}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sections.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${xml}<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${xml}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sections.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sections.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${xml}<styleSheet xmlns="${ns}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1A205F"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf xfId="0" numFmtId="164" applyNumberFormat="1"/><xf xfId="0" numFmtId="4" applyNumberFormat="1"/><xf xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>`],
    ...sections.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheet(s)]),
  ]);
}

export const PDF_ROWS = 2000;
/** The same tables on paper. Long lists are cut at a stated number of rows, because Excel suits them better. */
export async function tablePdf({ title, sections }: Sheets, lang: Lang, made: string) {
  const ar = lang === 'ar'; const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, autoFirstPage: false, bufferPages: true, info: { Title: title, Author: site.legalName } });
  const chunks: Buffer[] = []; doc.on('data', (c: Buffer) => chunks.push(c)); const finished = new Promise<Buffer>((ok, bad) => { doc.on('end', () => ok(Buffer.concat(chunks))); doc.on('error', bad); });
  addFaces(doc); const mark = (doc as unknown as { openImage(b: Buffer): Buffer }).openImage(await sealPng());
  const L = 34, W = 842 - 68, BOTTOM = 556; let y = 0;
  const page = (first = false) => { doc.addPage(); y = 30; if (first) { doc.image(mark, ar ? L + W - 40 : L, y - 4, { width: 40 }); write(doc, title, ar ? L : L + 52, y, { size: 17, weight: 700, max: W - 52, right: ar }); write(doc, made, ar ? L : L + 52, y + 22, { size: 8.5, color: MUTED, max: W - 52, right: ar }); y += 52; } };
  page(true); let left = PDF_ROWS;
  for (const s of sections) {
    const sum = s.columns.reduce((n, c) => n + (c.weight ?? 1), 0); const widths = s.columns.map((c) => W * (c.weight ?? 1) / sum);
    const at = (i: number) => { const before = widths.slice(0, i).reduce((a, b) => a + b, 0); return ar ? L + W - before - widths[i] : L + before; };
    const head = () => { doc.rect(L, y, W, 18).fill(NAVY); s.columns.forEach((c, i) => write(doc, c.label, at(i) + 5, y + 2.5, { size: 8.5, weight: 600, color: '#ffffff', max: widths[i] - 9, right: ar })); y += 21; };
    if (y > BOTTOM - 70) page();
    if (sections.length > 1) { write(doc, s.title, L, y + 4, { size: 12.5, weight: 700, max: W, right: ar }); y += 25; }
    head();
    if (!s.rows.length) { write(doc, ar ? 'لا يوجد' : 'None', L + 5, y, { size: 9, color: MUTED, max: W - 9, right: ar }); y += 16; }
    const rows = s.rows.slice(0, left); left -= rows.length;
    for (const row of rows) {
      const shown = row.map((v, i) => (v === null || v === undefined ? '' : typeof v === 'number' ? (s.columns[i].kind === 'amount' ? new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) : String(v)) : v.replace(/\s+/g, ' ').slice(0, 160)));
      if (y > BOTTOM - 26) { page(); head(); }
      const bottom = Math.max(...shown.map((v, i) => (v ? write(doc, v, at(i) + 5, y, { size: 8.5, max: widths[i] - 9, lines: 2, right: ar }) : y + 11.5))); y = bottom + 2.5;
      doc.lineWidth(0.3).strokeColor('#c9cbdc').moveTo(L, y).lineTo(L + W, y).stroke(); y += 2.5;
    }
    if (rows.length < s.rows.length) { write(doc, ar ? `تظهر أول ${rows.length} من ${s.rows.length}. نزّل ملف Excel لترى القائمة كاملة.` : `The first ${rows.length} of ${s.rows.length} are shown. Download the Excel file for the full list.`, L, y + 2, { size: 9, weight: 600, max: W, right: ar }); y += 16; }
    y += 12;
  }
  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) { doc.switchToPage(i); write(doc, `${site.legalName}   ${i + 1} / ${count}`, L, 572, { size: 8, color: MUTED, max: W }); }
  doc.end();
  return finished;
}
