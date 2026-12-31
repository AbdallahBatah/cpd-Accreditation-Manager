import 'server-only';
import { type AnyColumn, type SQL, sql } from 'drizzle-orm';
import { accreditationRecords as r, certificates as c, invoices as i, organisations as o, providers as p, users as u } from '@/db/schema';
import type { Asked } from './filters';
import { paidOf } from './money';
import { one } from './page';

type By = Record<string, AnyColumn | SQL>;
const low = (x: AnyColumn | SQL) => sql`lower(${x})`;
const ownerName = sql`(select lower(w.name) from app_users w where w.id = ${p.ownerId})`;
/** The columns each list can be put in order by. The names are the ones in the page address. */
export const sorts = {
  certificates: { learner: low(c.learner), number: c.number, course: low(c.title), provider: low(c.provider), hours: c.hours, started: c.startedOn, completed: c.completedOn, issued: c.createdAt, status: c.status, email: low(c.learnerEmail) },
  providers: { name: low(p.name), stage: p.stage, until: p.accreditedUntil, active: p.active, payment: p.payment, added: p.createdAt, owner: ownerName, courses: sql`(select count(*) from accreditation_records x where x.provider_id = ${p.id})`, certificates: sql`(select count(*) from learner_certificates x where x.provider_id = ${p.id})` },
  courses: { title: low(r.title), reference: r.reference, provider: low(p.name), from: r.issuedOn, until: r.expiresOn, status: r.status, hours: r.cpdHours, added: r.createdAt, certificates: sql`(select count(*) from learner_certificates x where x.record_id = ${r.id})` },
  clients: { name: low(o.legalName), stage: p.stage, owner: ownerName, registration: o.registrationNumber, person: low(u.name), email: low(u.email), opened: o.createdAt },
  invoices: { number: i.number, company: sql`lower(${i.buyer}->>'name')`, issued: i.issuedOn, due: i.dueOn, total: i.total, paid: sql`${paidOf}`, added: i.createdAt },
} satisfies Record<string, By>;

/** Reads ?sort=name or ?sort=-name. The usual order follows, so rows with the same value keep a fixed place. */
export function sorted(s: Asked, list: keyof typeof sorts, ...usual: SQL[]) {
  const asked = one(s.sort); const key = asked.replace(/^-/, ''); const by = (sorts[list] as By)[key];
  return by && Object.hasOwn(sorts[list], key) ? { sort: asked, order: [sql`${by} ${sql.raw(asked.startsWith('-') ? 'desc' : 'asc')} nulls last`, ...usual] } : { sort: '', order: usual };
}
