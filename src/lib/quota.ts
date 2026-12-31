import 'server-only';
import { and, count, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import { db } from '@/db';
import { certificates } from '@/db/schema';
import { addDays, today, type Provider } from './providers';

type Reader = Pick<ReturnType<typeof db>, 'select'>;
/** The first day of the accreditation year that is running now. Limits start again with each renewal. */
export function periodStart(p: Pick<Provider, 'accreditedUntil' | 'accreditedOn'>) {
  if (!p.accreditedUntil) return p.accreditedOn ?? '2000-01-01';
  const d = new Date(`${addDays(p.accreditedUntil, 1)}T00:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() - 1);
  // An accreditation can last several years. Count from the anniversary that has already passed.
  const now = today(); while (d.toISOString().slice(0, 10) > now) d.setUTCFullYear(d.getUTCFullYear() - 1);
  return d.toISOString().slice(0, 10);
}
// A corrected certificate replaces the first one, so the pair counts once.
const counted = ne(certificates.status, 'replaced');
export async function usedCertificates(p: Provider, tx: Reader = db()) {
  const [r] = await tx.select({ n: count() }).from(certificates).where(and(eq(certificates.providerId, p.id), counted, gte(certificates.issuedOn, periodStart(p))));
  return r.n;
}
export async function usedForCourse(recordId: string, tx: Reader = db()) {
  const [r] = await tx.select({ n: count() }).from(certificates).where(and(eq(certificates.recordId, recordId), counted));
  return r.n;
}
/** How many each of these people already has from this provider in the current period, by name in lower case. */
export async function usedByLearner(p: Provider, names: string[], tx: Reader = db()) {
  const key = sql<string>`lower(${certificates.learner})`; const out = new Map<string, number>();
  for (let i = 0; i < names.length; i += 500) for (const r of await tx.select({ k: key, n: count() }).from(certificates).where(and(eq(certificates.providerId, p.id), counted, gte(certificates.issuedOn, periodStart(p)), inArray(key, names.slice(i, i + 500)))).groupBy(key)) out.set(r.k, r.n);
  return out;
}
