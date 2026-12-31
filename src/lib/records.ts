import 'server-only';
import { and, asc, eq, exists, ne } from 'drizzle-orm';
import { db } from '@/db';
import { accreditationRecords as r, providers as p } from '@/db/schema';

export type PublicStatus = 'active' | 'expired' | 'suspended' | 'withdrawn';

/** An active record stops being active the day after its end date, whatever is stored. */
export function currentStatus(stored: PublicStatus, expiresOn: string, today = new Date()): PublicStatus {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(today);
  return stored === 'active' && expiresOn < day ? 'expired' : stored;
}

export const cleanReference = (v: string) => v.trim().toUpperCase().slice(0, 60);

export async function findRecord(reference: string) {
  const [row] = await db()
    .select({
      reference: r.reference, title: r.title, category: r.category, deliveryMode: r.deliveryMode,
      cpdHours: r.cpdHours, issuedOn: r.issuedOn, expiresOn: r.expiresOn, status: r.status, provider: p.name,
    })
    .from(r).innerJoin(p, eq(r.providerId, p.id))
    .where(eq(r.reference, cleanReference(reference))).limit(1);
  return row ? { ...row, status: currentStatus(row.status, row.expiresOn) } : null;
}

/** A provider's own accreditation number, with the activities it covers today. */
export async function findProvider(number: string) {
  const [row] = await db().select().from(p).where(eq(p.number, cleanReference(number))).limit(1);
  if (!row?.accreditedUntil || !['accredited', 'suspended'].includes(row.stage)) return null;
  const status: PublicStatus = row.stage === 'suspended' ? 'suspended' : currentStatus('active', row.accreditedUntil);
  const all = await db().select({ reference: r.reference, title: r.title, status: r.status, expiresOn: r.expiresOn }).from(r).where(eq(r.providerId, row.id)).orderBy(asc(r.title));
  return { number: row.number!, name: row.name, status, paused: !row.active, from: row.accreditedOn, until: row.accreditedUntil, courses: all.filter((c) => currentStatus(c.status, c.expiresOn) === 'active') };
}

export async function listProviders() {
  const d = db();
  const rows = await d.select().from(p)
    .where(and(eq(p.listed, true), eq(p.active, true), ne(p.stage, 'suspended'), exists(d.select({ id: r.id }).from(r).where(eq(r.providerId, p.id)))))
    .orderBy(asc(p.name));
  const records = rows.length ? await d.select().from(r) : [];
  return rows.map((row) => ({
    ...row,
    records: records.filter((x) => x.providerId === row.id).map((x) => ({ ...x, status: currentStatus(x.status, x.expiresOn) })),
  }));
}
