import 'server-only';
import sharp from 'sharp';

/** Keeps the pen strokes of a scanned or photographed signature, on a clear background. Throws when there are none. */
export async function inkOnly(original: Buffer) {
  const base = sharp(original, { limitInputPixels: 25_000_000 }).rotate().flatten({ background: '#fff' }).resize(900, 420, { fit: 'inside', withoutEnlargement: true }).greyscale();
  const { data, info } = await base.clone().raw().toBuffer({ resolveWithObject: true });
  // The paper around each point, so that a shadow across a photo is not taken for ink.
  const paper = await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } }).blur(Math.max(8, info.width / 18)).greyscale().raw().toBuffer({ resolveWithObject: true });
  const at = (b: Buffer, channels: number, i: number) => b[i * channels]; const n = info.width * info.height; const out = Buffer.alloc(n * 4);
  let left = info.width, right = -1, top = info.height, bottom = -1, inked = 0;
  for (let i = 0; i < n; i++) {
    const depth = at(paper.data, paper.info.channels, i) - at(data, info.channels, i); const a = Math.max(0, Math.min(255, (depth - 18) * 5));
    out[i * 4] = 0x14; out[i * 4 + 1] = 0x18; out[i * 4 + 2] = 0x48; out[i * 4 + 3] = a;
    if (a > 110) { const x = i % info.width, y = Math.floor(i / info.width); inked++; left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
  }
  if (inked < 60 || right - left < 12) throw new Error('no ink');
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).extract({ left, top, width: right - left + 1, height: bottom - top + 1 }).png().toBuffer();
}
