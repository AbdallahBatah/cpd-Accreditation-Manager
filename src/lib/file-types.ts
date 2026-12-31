/** What may be uploaded. The browser's own claim about a file is ignored: the name and the first bytes must agree. */
export const MAX_FILE = 10 * 1024 * 1024;
export const ACCEPT = '.pdf,.docx,.xlsx,.pptx,.jpg,.jpeg,.png';

const office = 'application/vnd.openxmlformats-officedocument.';
const zip = [0x50, 0x4b, 0x03, 0x04];
const kinds: Record<string, { mime: string; start: number[]; holds?: string }> = {
  pdf: { mime: 'application/pdf', start: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  docx: { mime: `${office}wordprocessingml.document`, start: zip, holds: 'word/' },
  xlsx: { mime: `${office}spreadsheetml.sheet`, start: zip, holds: 'xl/' },
  pptx: { mime: `${office}presentationml.presentation`, start: zip, holds: 'ppt/' },
  jpg: { mime: 'image/jpeg', start: [0xff, 0xd8, 0xff] },
  jpeg: { mime: 'image/jpeg', start: [0xff, 0xd8, 0xff] },
  png: { mime: 'image/png', start: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
};

export function fileType(name: string, data: Buffer) {
  const k = kinds[name.split('.').pop()?.toLowerCase() ?? ''];
  return k && k.start.every((b, i) => data[i] === b) && (!k.holds || data.includes(k.holds)) ? k.mime : null;
}

/** Keeps letters of any language, and drops anything that could change a path, a header or the reading direction. */
export function safeName(name: string) {
  const clean = (name.split(/[\\/]/).pop() ?? '').replace(/[\p{C}"<>:|?*]/gu, '').replace(/\s+/g, ' ').trim();
  const dot = clean.lastIndexOf('.');
  return dot > 0 ? clean.slice(0, dot).slice(0, 110) + clean.slice(dot) : clean.slice(0, 110);
}
export const fileSize = (n: number, lang: 'en' | 'ar') => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} ${lang === 'ar' ? 'ك.ب' : 'KB'}` : `${(n / 1024 / 1024).toFixed(1)} ${lang === 'ar' ? 'م.ب' : 'MB'}`);
