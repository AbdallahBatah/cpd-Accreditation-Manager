import 'server-only';
import { inflateRawSync } from 'node:zlib';

const MAX_TEXT = 30 * 1024 * 1024;
const entity: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (v: string) => v.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, h, d, n) => {
  const code = h ? parseInt(h, 16) : d ? Number(d) : 0;
  return n ? entity[n] ?? all : code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
});
const texts = (xml: string) => [...xml.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => plain(m[1])).join('');

/** Reads named parts of a zip file. Sizes are capped so that a small file cannot unpack into a huge one. */
function unzip(b: Buffer, want: (name: string) => boolean) {
  const end = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) throw new Error('not a zip file');
  const out = new Map<string, string>(); let at = b.readUInt32LE(end + 16); let left = MAX_TEXT;
  for (let i = b.readUInt16LE(end + 10); i > 0 && b.readUInt32LE(at) === 0x02014b50; i--) {
    const method = b.readUInt16LE(at + 10), size = b.readUInt32LE(at + 20), n = b.readUInt16LE(at + 28), local = b.readUInt32LE(at + 42);
    const name = b.toString('utf8', at + 46, at + 46 + n);
    if (want(name)) {
      const from = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28); const raw = b.subarray(from, from + size);
      const data = method === 0 ? raw : inflateRawSync(raw, { maxOutputLength: Math.max(1, left) });
      left -= data.length; out.set(name, data.toString('utf8'));
    }
    at += 46 + n + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
  }
  return out;
}

/** The first sheet of an Excel workbook as rows of text. */
export function readXlsx(b: Buffer, maxRows: number): string[][] {
  const parts = unzip(b, (n) => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(n));
  const id = /<sheet\s[^>]*r:id="([^"]+)"/.exec(parts.get('xl/workbook.xml') ?? '')?.[1];
  const rel = [...(parts.get('xl/_rels/workbook.xml.rels') ?? '').matchAll(/<Relationship\s[^>]*>/g)].map((m) => m[0]).find((r) => r.includes(`Id="${id}"`));
  const target = /Target="([^"]+)"/.exec(rel ?? '')?.[1].replace(/^\/?(xl\/)?/, 'xl/');
  const sheet = parts.get(target ?? '') ?? parts.get('xl/worksheets/sheet1.xml');
  if (!sheet) throw new Error('no sheet');
  const shared = [...(parts.get('xl/sharedStrings.xml') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]));
  const rows: string[][] = [];
  for (const row of sheet.matchAll(/<row[\s>][\s\S]*?<\/row>/g)) {
    if (rows.length >= maxRows) break;
    const cells: string[] = [];
    for (const c of row[0].matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const col = [...(/\br="([A-Z]+)/.exec(c[1])?.[1] ?? '')].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1;
      if (col > 25) continue;
      const v = plain(/<v>([\s\S]*?)<\/v>/.exec(c[2] ?? '')?.[1] ?? '');
      cells[col < 0 ? cells.length : col] = /\bt="s"/.test(c[1]) ? shared[Number(v)] ?? '' : /\bt="inlineStr"/.test(c[1]) ? texts(c[2] ?? '') : v;
    }
    rows.push(Array.from(cells, (v) => v ?? ''));
  }
  return rows;
}

export function readCsv(b: Buffer, maxRows: number): string[][] {
  let s: string;
  // Excel in Arabic often saves CSV files in its own older encoding.
  try { s = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { s = new TextDecoder('windows-1256').decode(b); }
  s = s.replace(/^\uFEFF/, '');
  const first = s.split('\n', 1)[0]; const sep = ['\t', ';', ','].find((c) => first.includes(c)) ?? ',';
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i <= s.length && rows.length < maxRows; i++) {
    const c = s[i];
    if (quoted && c !== undefined) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === undefined) { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  return rows;
}
