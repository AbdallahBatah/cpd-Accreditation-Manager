import 'server-only';
import { randomInt } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { providers } from '@/db/schema';

// No letters or numbers that are easily mixed up, because people read these out.
const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const cleanCode = (v: string) => v.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);

/** The code a company gives to others. Made the first time it is needed, and then kept. */
export async function referralCode(p: { id: string; referralCode: string | null }) {
  if (p.referralCode) return p.referralCode;
  for (let i = 0; i < 5; i++) {
    const code = Array.from({ length: 8 }, () => letters[randomInt(letters.length)]).join('');
    try { await db().update(providers).set({ referralCode: code }).where(and(eq(providers.id, p.id), isNull(providers.referralCode))); } catch { continue; }
    const [row] = await db().select({ code: providers.referralCode }).from(providers).where(eq(providers.id, p.id));
    if (row?.code) return row.code;
  }
  return '';
}
export async function referrerOf(code: string) {
  if (!code) return null;
  const [p] = await db().select({ id: providers.id, name: providers.name }).from(providers).where(eq(providers.referralCode, code));
  return p ?? null;
}
