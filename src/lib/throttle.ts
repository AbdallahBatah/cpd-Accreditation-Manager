import 'server-only';
import { createHash } from 'node:crypto';
import { and, count, eq, gt, lt } from 'drizzle-orm';
import { headers } from 'next/headers';
import { db } from '@/db';
import { attempts } from '@/db/schema';

const hash = (key: string) => createHash('sha256').update(key).digest('hex');

/** Records a try and says whether there have now been too many. The try is counted first, so parallel requests cannot slip through. */
export async function tooMany(key: string, max: number, minutes: number) {
  const k = hash(key);
  await db().insert(attempts).values({ key: k });
  if (Math.random() < 0.02) await db().delete(attempts).where(lt(attempts.createdAt, new Date(Date.now() - 86_400_000)));
  const [r] = await db().select({ n: count() }).from(attempts).where(and(eq(attempts.key, k), gt(attempts.createdAt, new Date(Date.now() - minutes * 60_000))));
  return r.n > max;
}

export async function clearTries(key: string) {
  await db().delete(attempts).where(eq(attempts.key, hash(key)));
}

/** Good enough to slow down one busy visitor. The limits that matter are per email address, because this header can be faked. */
export async function visitor() {
  return (await headers()).get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
}
