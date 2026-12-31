import 'server-only';
import { and, asc, eq, gte, ilike, lte, or } from 'drizzle-orm';
import { likeText } from '@/components/Filters';
import { db } from '@/db';
import { accreditationRecords as r, providerFiles, providers as p, sessionsOnOffer as s } from '@/db/schema';
import { addDays, today } from './providers';
import { cleanReference, currentStatus } from './records';

/** The address of a provider's own page. */
export const providerPath = (number: string) => `/providers/${encodeURIComponent(number)}`;

/** Only for a provider that agreed to be listed. Once its accreditation ends, nothing is advertised any more. */
export async function publicProvider(number: string) {
  const [row] = await db().select().from(p).where(and(eq(p.number, cleanReference(number)), eq(p.listed, true), eq(p.active, true), eq(p.stage, 'accredited')));
  if (!row?.accreditedUntil) return null;
  const live = row.accreditedUntil >= today();
  const [[logo], courses, dates] = await Promise.all([
    db().select({ id: providerFiles.id }).from(providerFiles).where(and(eq(providerFiles.providerId, row.id), eq(providerFiles.kind, 'logo'), eq(providerFiles.approved, true))).limit(1),
    live ? db().select().from(r).where(eq(r.providerId, row.id)).orderBy(asc(r.title)) : [], live ? upcoming({ provider: row.id }) : []]);
  return { row, live, logo: logo?.id, courses: courses.filter((c) => currentStatus(c.status, c.expiresOn) === 'active'), dates };
}

/** Course dates that have not finished, of current courses of listed and accredited providers. */
export async function upcoming(f: { provider?: string; q?: string; from?: string; online?: boolean } = {}) {
  const now = today();
  const rows = await db().select({ s, title: r.title, reference: r.reference, hours: r.cpdHours, price: r.price, currency: r.currency, bookingUrl: r.bookingUrl, provider: p.name, providerAr: p.nameAr, number: p.number }).from(s).innerJoin(r, eq(r.id, s.recordId)).innerJoin(p, eq(p.id, r.providerId))
    .where(and(gte(s.endsOn, f.from && f.from > now ? f.from : now), lte(s.startsOn, addDays(now, 730)), eq(p.listed, true), eq(p.active, true), eq(p.stage, 'accredited'), gte(p.accreditedUntil, now), eq(r.status, 'active'), gte(r.expiresOn, now),
      f.provider ? eq(p.id, f.provider) : undefined, f.online === undefined ? undefined : eq(s.online, f.online), f.q ? or(...[r.title, p.name, p.nameAr, s.place].map((c) => ilike(c, likeText(f.q!)))) : undefined)).orderBy(asc(s.startsOn), asc(r.title)).limit(300);
  return rows;
}
export type Upcoming = Awaited<ReturnType<typeof upcoming>>[number];
