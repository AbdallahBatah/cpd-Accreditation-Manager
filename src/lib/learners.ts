import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

const secret = () => { const s = process.env.AUTH_SECRET; if (!s) throw new Error('AUTH_SECRET is missing'); return s; };
export const sign = (purpose: string, text: string) => createHmac('sha256', secret()).update(`${purpose}:${text}`).digest('base64url');
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/** Lets the holder of the emailed address open their own certificate without an account. */
export const certificateKey = (number: string) => sign('certificate', number).slice(0, 32);
export const keyWorks = (number: string, key: string) => same(certificateKey(number), key);

/** A signed note of an email address with an end time, for the link that is emailed and for the cookie that follows it. */
export function pass(purpose: 'link' | 'visit', email: string, minutes: number) {
  const body = Buffer.from(JSON.stringify([email, Date.now() + minutes * 60_000])).toString('base64url');
  return `${body}.${sign(`learner-${purpose}`, body)}`;
}
export function readPass(purpose: 'link' | 'visit', v: string | undefined): string | null {
  const [body, mark] = (v ?? '').split('.');
  if (!body || !mark || v!.length > 1000 || !same(sign(`learner-${purpose}`, body), mark)) return null;
  try { const [email, end] = JSON.parse(Buffer.from(body, 'base64url').toString()) as [string, number]; return end > Date.now() ? email : null; } catch { return null; }
}
export const LEARNER_COOKIE = 'icpd-learner';
