import 'server-only';
import type { T } from './i18n';
import { type Doc, textWidth, write } from './certificate-pdf';

// Written here and not imported: certificate-pdf needs this file while it is still loading.
const NAVY = '#1a205f';

/** Draws a certificate design written in simple HTML. Only the upper part of the page belongs to the design:
 *  the frame, our seal, the facts, the signatures, the number, the QR code and the legal line are always drawn by the site. */
export const AREA = { x: 36, y: 36, w: 770, h: 340 };
export const DESIGN_LIMIT = 600_000;
type Style = Record<string, string>;
type Node = { tag: string; attrs: Record<string, string>; own: Style; kids: (Node | string)[] };
export type Design = { root: Node; seal: 'left' | 'centre' | 'right' };

const INLINE = new Set(['span', 'b', 'strong', 'i', 'em', 'u', 'small', 'br', 'font', 'a']); const VOID = new Set(['br', 'img', 'hr', 'meta', 'link', 'input']); const SKIP = new Set(['head', 'title', 'script', 'noscript', 'template']);
const base: Record<string, Style> = { h1: { 'font-size': '40px', 'font-weight': '700' }, h2: { 'font-size': '28px', 'font-weight': '700' }, h3: { 'font-size': '20px', 'font-weight': '600' }, b: { 'font-weight': '700' }, strong: { 'font-weight': '700' }, small: { 'font-size': '13px' }, hr: { 'border-top': `1px solid ${NAVY}`, margin: '8px 0' } };
const plain = (v: string) => v.replace(/&(nbsp|amp|lt|gt|quot|#39|copy);/g, (_, k: string) => ({ nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", copy: '©' })[k] ?? '');
const styles = (v: string): Style => Object.fromEntries(v.split(/;(?![^(]*\))/).map((d) => { const i = d.indexOf(':'); return [d.slice(0, i).trim().toLowerCase(), d.slice(i + 1).replace(/!important/, '').trim()]; }).filter(([k, x]) => k && x));

export function parseDesign(html: string): Design {
  const rules: { tag?: string; id?: string; classes: string[]; style: Style }[] = []; let text = html.replace(/<!--[\s\S]*?-->|<!doctype[^>]*>/gi, '');
  text = text.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (_, css: string) => {
    for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) for (const s of m[1].split(',')) { const k = /^([a-z0-9]+)?(#[\w-]+)?((?:\.[\w-]+)*)$/i.exec(s.trim()); if (k && k[0]) rules.push({ tag: k[1]?.toLowerCase(), id: k[2]?.slice(1), classes: k[3].split('.').filter(Boolean), style: styles(m[2]) }); }
    return '';
  });
  const root: Node = { tag: 'div', attrs: {}, own: {}, kids: [] }; const open: Node[] = [root]; let seal: Design['seal'] = 'left', count = 0;
  for (const m of text.matchAll(/<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+)/gi)) {
    if (m[4] !== undefined) { if (!open.some((n) => SKIP.has(n.tag))) open.at(-1)!.kids.push(plain(m[4])); continue; }
    const tag = m[2].toLowerCase();
    if (m[1]) { const at = open.findLastIndex((n) => n.tag === tag); if (at > 0) open.length = at; continue; }
    if (++count > 400 || open.length > 14) break;
    const attrs: Record<string, string> = {}; for (const a of m[3].matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1].toLowerCase()] = plain(a[2] ?? a[3] ?? '');
    if (/^(left|centre|center|right)$/.test(attrs['data-seal'] ?? '')) seal = attrs['data-seal'].replace('center', 'centre') as Design['seal'];
    const names = (attrs.class ?? '').split(/\s+/);
    const own = Object.assign({}, base[tag], ...rules.filter((r) => (!r.tag || r.tag === tag) && (!r.id || r.id === attrs.id) && r.classes.every((c) => names.includes(c))).map((r) => r.style), styles(attrs.style ?? '')) as Style;
    // The page itself has no colours of its own here, so html and body act as plain boxes.
    const node: Node = { tag, attrs, own, kids: [] }; open.at(-1)!.kids.push(node);
    if (!VOID.has(tag) && !m[3].trim().endsWith('/')) open.push(node);
  }
  return { root, seal };
}

const NEEDED = ['learner', 'course', 'provider', 'trainers', 'statement'] as const;
const FIXED = ['certificate of completion', 'accredited cpd activity'];
/** What is wrong with an uploaded design, or null. */
export function designProblem(html: string): T | null {
  if (!/<[a-z]/i.test(html)) return { en: 'This is not an HTML file.', ar: 'هذا ليس ملف HTML.' };
  if (/<\s*(script|iframe|object|embed|link|svg|form)\b|\son\w+\s*=|@import|url\s*\(|javascript:/i.test(html)) return { en: 'Remove scripts, forms, SVG, and links to other files or fonts. Put pictures inside the file as PNG or JPG data.', ar: 'أزل البرامج والنماذج وSVG والروابط إلى ملفات أو خطوط أخرى. ضع الصور داخل الملف كبيانات PNG أو JPG.' };
  if ([...html.matchAll(/<img\b[^>]*?src\s*=\s*["']([^"']*)/gi)].some((m) => !/^data:image\/(png|jpe?g);base64,|^\{\{logo\}\}$/.test(m[1]))) return { en: 'Pictures must be inside the file as PNG or JPG data, or {{logo}} for your logo.', ar: 'يجب أن تكون الصور داخل الملف كبيانات PNG أو JPG، أو {{logo}} لشعارك.' };
  const missing = NEEDED.filter((k) => !html.includes(`{{${k}}}`)).map((k) => `{{${k}}}`);
  if (missing.length) return { en: `These places are missing: ${missing.join(', ')}. See the sample file.`, ar: `هذه المواضع ناقصة: ${missing.join('، ')}. انظر الملف النموذجي.` };
  const words = html.replace(/<style[\s\S]*?<\/style>|<[^>]*>/gi, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').toLowerCase(); const lost = FIXED.filter((f) => !words.includes(f));
  if (lost.length) return { en: `The fixed CPD wording must stay: "${lost.join('", "')}".`, ar: `يجب أن تبقى عبارات CPD الثابتة: «${lost.join('»، «')}».` };
  return null;
}

const PX = 0.75;
const size = (v: string | undefined, of: number, em = 12): number | null => { const m = /^(-?[\d.]+)(px|pt|%|em|rem)?$/.exec((v ?? '').trim()); if (!m) return null; const n = Number(m[1]); return m[2] === '%' ? of * n / 100 : m[2] === 'pt' ? n : m[2] === 'em' ? n * em : m[2] === 'rem' ? n * 12 : n * PX; };
const colour = (v: string | undefined) => { const t = (v ?? '').trim().toLowerCase(); const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(t); if (rgb) return `#${rgb.slice(1, 4).map((n) => Math.min(255, Number(n)).toString(16).padStart(2, '0')).join('')}`; return /^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(t) || ['white', 'black', 'navy', 'gold', 'silver', 'gray', 'grey', 'red', 'maroon', 'green', 'teal', 'blue'].includes(t) ? t : null; };
const sides = (s: Style, key: string, of: number, em: number) => { const all = (s[key] ?? '').split(/\s+/).filter(Boolean).map((v) => size(v, of, em) ?? 0); const [t = 0, r = t, b = t, l = r] = all; return { t: size(s[`${key}-top`], of, em) ?? t, r: size(s[`${key}-right`], of, em) ?? r, b: size(s[`${key}-bottom`], of, em) ?? b, l: size(s[`${key}-left`], of, em) ?? l }; };
const line = (v: string | undefined) => { if (!v || /none|^0/.test(v.trim())) return null; const parts = v.split(/\s+(?![^(]*\))/); return { w: size(parts.find((p) => /^[\d.]/.test(p)), 0) ?? PX, c: colour(parts.find((p) => colour(p))) ?? NAVY }; };

type Look = { color: string; size: number; weight: 400 | 600 | 700; align: string; lh: number; upper: boolean };
type Word = { text: string; look: Look; br?: boolean };
type Box = { x: number; y: number; w: number; h: number };

export function drawDesign(doc: Doc, d: Design, values: Record<string, string>, logo: Buffer | null) {
  const fill = (v: string) => v.replace(/\{\{(\w+)\}\}/g, (_, k: string) => values[k] ?? '');
  const pictures = new Map<string, Buffer | null>();
  const picture = (src: string) => { if (src === '{{logo}}') return logo; if (!pictures.has(src)) { let b: Buffer | null = null; try { b = (doc as unknown as { openImage(b: Buffer): Buffer }).openImage(Buffer.from(src.slice(src.indexOf(',') + 1), 'base64')); } catch { /* A broken picture is left out. */ } pictures.set(src, b); } return pictures.get(src)!; };
  let scale = 1; let heights = new Map<Node, Map<number, number>>();
  const lookOf = (s: Style, up: Look): Look => ({ color: colour(s.color) ?? up.color, size: s['font-size'] ? (size(s['font-size'], up.size, up.size) ?? up.size) * (/%|\dem/.test(s['font-size']) ? 1 : scale) : up.size, weight: s['font-weight'] ? (/bold/.test(s['font-weight']) || Number(s['font-weight']) >= 700 ? 700 : Number(s['font-weight']) >= 500 ? 600 : 400) : up.weight, align: s['text-align'] ?? up.align, lh: /^[\d.]+$/.test(s['line-height'] ?? '') ? Math.min(3, Math.max(0.9, Number(s['line-height']))) : up.lh, upper: s['text-transform'] ? s['text-transform'] === 'uppercase' : up.upper });

  /** One paragraph. Text that holds a name or a title is made smaller until it fits its number of lines. */
  const paragraph = (parts: (Node | string)[], look: Look, box: Box, draw: boolean, lines: number) => {
    const words: Word[] = []; let glued = false;
    const add = (v: string, l: Look) => { const t = fill(v); const list = t.split(/\s+/); list.forEach((w, i) => { if (!w) { if (i < list.length - 1 || /\s$/.test(t)) glued = false; return; } const text = l.upper ? w.toUpperCase() : w; if (glued && i === 0 && words.length && !/^\s/.test(t)) words.push({ text: `\u2060${text}`, look: l }); else words.push({ text, look: l }); glued = i === list.length - 1 && !/\s$/.test(t); }); };
    const walk = (list: (Node | string)[], l: Look) => { for (const k of list) if (typeof k === 'string') add(k, l); else if (k.tag === 'br') { words.push({ text: '', look: l, br: true }); glued = false; } else walk(k.kids, lookOf(k.own, l)); };
    walk(parts, look);
    if (!words.some((w) => w.text)) return 0;
    let shrink = 1; let rows: { words: Word[]; w: number; size: number }[];
    for (;;) {
      rows = [{ words: [], w: 0, size: 0 }];
      for (const w of words) {
        const row = rows.at(-1)!; const s = w.look.size * shrink; if (w.br) { row.size ||= s; rows.push({ words: [], w: 0, size: 0 }); continue; }
        const joined = w.text.startsWith('\u2060'); const wide = textWidth(doc, w.text.replace('\u2060', ''), w.look.weight, s), gap = row.words.length && !joined ? textWidth(doc, ' ', w.look.weight, s) : 0;
        if (row.words.length && !joined && row.w + gap + wide > box.w) rows.push({ words: [w], w: wide, size: s }); else { row.words.push(w); row.w += gap + wide; row.size = Math.max(row.size, s); }
      }
      if ((rows.length <= lines && rows.every((r) => r.w <= box.w + 0.5)) || shrink <= 0.45) break;
      shrink -= 0.05;
    }
    let y = box.y;
    for (const r of rows) {
      const high = r.size * look.lh;
      if (draw && r.words.length) {
        const same = r.words.every((w) => w.look.color === r.words[0].look.color && w.look.weight === r.words[0].look.weight && w.look.size === r.words[0].look.size); const text = r.words.map((w, i) => (i && !w.text.startsWith('\u2060') ? ' ' : '') + w.text.replace('\u2060', '')).join('');
        let x = look.align === 'center' ? box.x + (box.w - r.w) / 2 : look.align === 'right' || look.align === 'end' ? box.x + box.w - r.w : box.x; const top = y + (high - r.size * 1.35) / 2;
        // A line with Arabic is put in order as a whole, so it keeps one look.
        if (same || /\p{Script=Arabic}/u.test(text)) write(doc, text, x, top, { size: r.words[0].look.size * shrink, weight: r.words[0].look.weight, color: r.words[0].look.color, max: 5000 });
        else for (const [i, w] of r.words.entries()) { const s = w.look.size * shrink, joined = w.text.startsWith('\u2060'), t = w.text.replace('\u2060', ''); if (i && !joined) x += textWidth(doc, ' ', w.look.weight, s); write(doc, t, x, top + (r.size - s) * 1.05, { size: s, weight: w.look.weight, color: w.look.color, max: 5000 }); x += textWidth(doc, t, w.look.weight, s); }
      }
      y += high;
    }
    return y - box.y;
  };

  const heightOf = (n: Node, w: number, up: Look) => { const seen = heights.get(n) ?? new Map<number, number>(); heights.set(n, seen); const k = Math.round(w * 100); if (!seen.has(k)) seen.set(k, block(n, { x: 0, y: 0, w, h: 0 }, up, false, AREA)); return seen.get(k)!; };
  /** Lays out one box and everything in it. Answers with the height it takes, outer spaces included. */
  const block = (n: Node, at: Box, up: Look, draw: boolean, holder: Box): number => {
    const s = n.own; if (s.display === 'none' || SKIP.has(n.tag) || (n.attrs['data-if'] === 'logo' && !logo)) return 0;
    const look = lookOf(s, up), m = sides(s, 'margin', at.w, look.size), p = sides(s, 'padding', at.w, look.size); const auto = /auto/.test(s.margin ?? '') || s['margin-left'] === 'auto';
    const wide = Math.min(size(s.width, at.w, look.size) ?? at.w, size(s['max-width'], at.w, look.size) ?? 1e6); const w = s.width || s['max-width'] ? Math.min(wide, at.w) : at.w - m.l - m.r; const x = auto ? at.x + (at.w - w) / 2 : at.x + m.l, y = at.y + m.t * scale;
    if (n.tag === 'img') { const pic = picture(n.attrs.src ?? ''); if (!pic) return 0; const iw = size(s.width ?? n.attrs.width, at.w) ?? 90, ih = size(s.height ?? n.attrs.height, AREA.h) ?? 60; const left = look.align === 'center' ? at.x + (at.w - iw) / 2 : look.align === 'right' ? at.x + at.w - iw : x; if (draw) doc.image(pic, left, y, { fit: [iw, ih], align: look.align === 'center' ? 'center' : look.align === 'right' ? 'right' : undefined, valign: 'center' }); return ih + (m.t + m.b) * scale; }
    const edge = { t: line(s['border-top'] ?? s.border), r: line(s['border-right'] ?? s.border), b: line(s['border-bottom'] ?? s.border), l: line(s['border-left'] ?? s.border) };
    const inner: Box = { x: x + p.l + (edge.l?.w ?? 0), y: y + p.t * scale + (edge.t?.w ?? 0), w: Math.max(4, w - p.l - p.r - (edge.l?.w ?? 0) - (edge.r?.w ?? 0)), h: 0 };
    const paint = draw ? (h: number) => {
      const back = colour(s['background-color'] ?? s.background); const round = size(s['border-radius'], w) ?? 0; const see = Number(s.opacity ?? 1);
      doc.save(); if (see < 1) doc.opacity(Math.max(0, see));
      if (back) (round ? doc.roundedRect(x, y, w, h, Math.min(round, h / 2, w / 2)) : doc.rect(x, y, w, h)).fill(back);
      if (s.border && round && edge.t) doc.lineWidth(edge.t.w).strokeColor(edge.t.c).roundedRect(x, y, w, h, Math.min(round, h / 2, w / 2)).stroke();
      else for (const [e, x1, y1, x2, y2] of [[edge.t, x, y, x + w, y], [edge.b, x, y + h, x + w, y + h], [edge.l, x, y, x, y + h], [edge.r, x + w, y, x + w, y + h]] as const) if (e) doc.lineWidth(e.w).strokeColor(e.c).moveTo(x1, y1).lineTo(x2, y2).stroke();
      doc.restore();
    } : null;
    const fixed = size(s.height, holder.h, look.size); const outer = (h: number) => h + (m.t + m.b) * scale; const extra = p.t * scale + p.b * scale + (edge.t?.w ?? 0) + (edge.b?.w ?? 0);
    if (paint) paint(fixed ?? heightOf(n, at.w, up) - (m.t + m.b) * scale);
    let cy = inner.y; let run: (Node | string)[] = []; const own = /relative|absolute/.test(s.position ?? '');
    const flush = () => { if (!run.length) return; const raw = JSON.stringify(run.map((r) => (typeof r === 'string' ? r : words(r)))); const lines = Number(n.attrs['data-lines']) || (raw.includes('{{learner}}') ? 1 : /\{\{(course|provider|trainers|statement)\}\}/.test(raw) ? 2 : 99); cy += paragraph(run, look, { ...inner, y: cy }, draw, lines); run = []; };
    for (const k of n.kids) {
      if (typeof k === 'string' || INLINE.has(k.tag)) { run.push(k); continue; }
      flush();
      if (k.own.position === 'absolute') { if (draw) absolute(k, look, own ? { x, y, w, h: fixed ?? AREA.h } : holder); continue; }
      cy += block(k, { ...inner, y: cy }, look, draw, own ? { x, y, w, h: fixed ?? AREA.h } : holder);
    }
    flush();
    return outer(fixed ?? cy - inner.y + extra);
  };
  const words = (n: Node): string => n.kids.map((k) => (typeof k === 'string' ? k : words(k))).join(' ');
  const absolute = (n: Node, up: Look, box: Box) => {
    const s = n.own, l = size(s.left, box.w), r = size(s.right, box.w), t = size(s.top, box.h), b = size(s.bottom, box.h); const w = size(s.width, box.w) ?? box.w - (l ?? 0) - (r ?? 0); const h = size(s.height, box.h) ?? (t !== null && b !== null ? box.h - t - b : null);
    const node: Node = { ...n, own: { ...s, position: 'relative', width: `${w}pt`, margin: '0', ...(h !== null && { height: `${h}pt` }) } }; const x = l !== null ? box.x + l : r !== null ? box.x + box.w - r - w : box.x;
    const y = t !== null ? box.y + t : b !== null ? box.y + box.h - b - (h ?? heightOf(node, w, up)) : box.y; block(node, { x, y, w, h: 0 }, up, true, box);
  };
  const start: Look = { color: NAVY, size: 12, weight: 400, align: 'left', lh: 1.35, upper: false };
  // A long title with many additions makes the whole design a little smaller, so that nothing runs into the facts below.
  for (; scale > 0.6; scale -= 0.06) { heights = new Map(); if (heightOf(d.root, AREA.w, { ...start, size: 12 * scale }) <= AREA.h + 0.5) break; }
  doc.save(); doc.rect(AREA.x, AREA.y, AREA.w, AREA.h).clip(); block(d.root, { ...AREA }, { ...start, size: 12 * scale }, true, AREA); doc.restore();
}
