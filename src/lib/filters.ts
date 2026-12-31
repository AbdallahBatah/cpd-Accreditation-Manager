import 'server-only';
import { and, eq, gte, ilike, inArray, isNotNull, isNull, lt, lte, or, sql } from 'drizzle-orm';
import { isDay, likeText, pick } from '@/components/Filters';
import { isCountry } from '@/content/countries';
import { services } from '@/content/services';
import { accreditationRecords, applications, auditEvents, certificates, certificateStatus, enquiries, enquiryKind, enquiryStatus, invoiceKind, invoices, organisations, orgKind, providerPayment, providers, providerStage, users } from '@/db/schema';
import { isId } from './applications';
import { lateSql, paidOf } from './money';
import { one } from './page';
import { addDays, RENEW_DAYS, today } from './providers';
import { salesKinds } from './roles';

/** What a page was asked to show. A list and its download read this in the same way, so both always hold the same rows. */
export type Asked = Record<string, string | string[] | undefined>;
const words80 = (v: Asked[string]) => one(v).trim().slice(0, 80);
const id = (v: Asked[string]) => (isId(one(v)) ? one(v) : '');

export function providerFilter(s: Asked, userId: string) {
  const f = { q: words80(s.q), stage: one(s.stage), active: one(s.active), payment: one(s.payment), country: one(s.country), ends: one(s.ends), owner: one(s.owner).slice(0, 60) };
  const stage = pick(f.stage, providerStage.enumValues), payment = pick(f.payment, providerPayment.enumValues); const now = today(), soon = addDays(now, RENEW_DAYS);
  const where = and(
    f.q ? or(...[providers.name, providers.nameAr, providers.email, providers.contactName, providers.number].map((c) => ilike(c, likeText(f.q)))) : undefined,
    stage && eq(providers.stage, stage), payment && eq(providers.payment, payment), f.active === 'yes' ? eq(providers.active, true) : f.active === 'no' ? eq(providers.active, false) : undefined,
    f.owner === 'none' ? isNull(providers.ownerId) : f.owner ? eq(providers.ownerId, f.owner === 'me' ? userId : f.owner) : undefined,
    isCountry(f.country) ? eq(providers.country, f.country) : undefined,
    f.ends === 'soon' ? and(gte(providers.accreditedUntil, now), lte(providers.accreditedUntil, soon)) : f.ends === 'past' ? lt(providers.accreditedUntil, now) : undefined);
  return { f, stage, payment, now, soon, where };
}

export function courseFilter(s: Asked) {
  const now = today(); const f = { q: words80(s.q), provider: id(s.provider), status: one(s.status), category: one(s.category) }; const like = likeText(f.q);
  const state = pick(f.status, ['active', 'expired', 'suspended', 'withdrawn'] as const); const category = services.find((x) => x.slug === f.category)?.slug;
  // "Expired" is worked out from the date, as on the public page.
  const where = and(f.q ? or(ilike(accreditationRecords.title, like), ilike(accreditationRecords.reference, like), ilike(providers.name, like)) : undefined, f.provider ? eq(accreditationRecords.providerId, f.provider) : undefined, category ? eq(accreditationRecords.category, category) : undefined,
    state === 'active' ? and(eq(accreditationRecords.status, 'active'), gte(accreditationRecords.expiresOn, now)) : state === 'expired' ? or(eq(accreditationRecords.status, 'expired'), and(eq(accreditationRecords.status, 'active'), lt(accreditationRecords.expiresOn, now))) : state && eq(accreditationRecords.status, state));
  return { f, state, category, now, where };
}

export function certificateFilter(s: Asked) {
  const f = { q: words80(s.q), provider: id(s.provider), course: id(s.course), status: one(s.status), paid: one(s.paid), from: isDay(one(s.from)), to: isDay(one(s.to)), batch: id(s.batch) };
  const status = pick(f.status, certificateStatus.enumValues);
  const where = and(f.q ? or(ilike(certificates.learner, likeText(f.q)), ilike(certificates.number, likeText(f.q)), ilike(certificates.learnerEmail, likeText(f.q))) : undefined, f.provider ? eq(certificates.providerId, f.provider) : undefined, f.course ? eq(certificates.recordId, f.course) : undefined,
    status && eq(certificates.status, status), f.paid === 'yes' ? eq(certificates.paid, true) : f.paid === 'no' ? eq(certificates.paid, false) : undefined, f.from ? gte(certificates.issuedOn, f.from) : undefined, f.to ? lte(certificates.issuedOn, f.to) : undefined, f.batch ? eq(certificates.batchId, f.batch) : undefined);
  return { f, status, where };
}

export function enquiryFilter(s: Asked, roles: string[], userId: string) {
  const status = enquiryStatus.enumValues.find((x) => x === one(s.status)) ?? (one(s.status) === 'all' ? 'all' as const : 'new' as const);
  const f = { q: words80(s.q), kind: one(s.kind), owner: one(s.owner).slice(0, 60), from: isDay(one(s.from)), to: isDay(one(s.to)) }; const kind = pick(f.kind, enquiryKind.enumValues);
  const where = and(status === 'all' ? undefined : eq(enquiries.status, status), roles.includes('administration') ? undefined : inArray(enquiries.kind, [...salesKinds]), kind && eq(enquiries.kind, kind),
    f.q ? or(...[enquiries.name, enquiries.email, enquiries.organisation, enquiries.message].map((c) => ilike(c, likeText(f.q)))) : undefined,
    f.owner === 'none' ? isNull(enquiries.ownerId) : f.owner ? eq(enquiries.ownerId, f.owner === 'me' ? userId : f.owner) : undefined,
    f.from ? gte(enquiries.createdAt, new Date(f.from)) : undefined, f.to ? lt(enquiries.createdAt, new Date(addDays(f.to, 1))) : undefined);
  return { f, status, kind, where };
}

export const invoiceStates = ['unpaid', 'part', 'overdue', 'paid', 'cancelled'] as const;
export function invoiceFilter(s: Asked) {
  const f = { q: words80(s.q), kind: one(s.kind), state: one(s.state), from: isDay(one(s.from)), to: isDay(one(s.to)) }; const kind = pick(f.kind, invoiceKind.enumValues), state = pick(f.state, invoiceStates); const now = today();
  const live = and(eq(invoices.kind, 'final'), isNull(invoices.cancelledAt)); const late = lateSql(now); const open = sql`${paidOf} < ${invoices.total}`;
  const where = and(
    f.q ? or(ilike(invoices.number, likeText(f.q)), sql`${invoices.buyer}->>'name' ilike ${likeText(f.q)}`) : undefined, kind && eq(invoices.kind, kind), f.from ? gte(invoices.issuedOn, f.from) : undefined, f.to ? lte(invoices.issuedOn, f.to) : undefined,
    state === 'cancelled' ? isNotNull(invoices.cancelledAt) : state === 'paid' ? and(live, sql`${paidOf} >= ${invoices.total}`) : state === 'overdue' ? and(live, open, late) : state === 'part' ? and(live, open, sql`not ${late}`, sql`${paidOf} > 0`) : state === 'unpaid' ? and(live, sql`not ${late}`, sql`${paidOf} = 0`) : undefined);
  return { f, kind, state, where };
}

export function applicationFilter(s: Asked, userId: string) {
  const f = { q: words80(s.q), category: one(s.category), owner: one(s.owner).slice(0, 60), country: one(s.country) }; const category = pick(f.category, services.map((x) => x.slug));
  const matches = and(
    f.q ? or(ilike(organisations.legalName, likeText(f.q)), sql`${applications.number}::text = ${f.q.replace(/^#/, '')}`) : undefined,
    !category ? undefined : sql`exists (select 1 from application_activities x where x.application_id = ${applications.id} and x.category = ${category} and x.removed_at is null)`,
    f.owner === 'none' ? isNull(providers.ownerId) : f.owner ? eq(providers.ownerId, f.owner === 'me' ? userId : f.owner) : undefined, isCountry(f.country) ? eq(organisations.country, f.country) : undefined);
  return { f, category, matches };
}

export function clientFilter(s: Asked, userId: string) {
  const f = { q: words80(s.q), access: one(s.access), stage: one(s.stage), active: one(s.active), payment: one(s.payment), owner: one(s.owner).slice(0, 60), kind: one(s.kind), country: one(s.country) };
  const stage = pick(f.stage, providerStage.enumValues), payment = pick(f.payment, providerPayment.enumValues), kind = pick(f.kind, orgKind.enumValues);
  const where = and(
    f.q ? or(...[organisations.legalName, organisations.registrationNumber, users.name, users.email, providers.number].map((c) => ilike(c, likeText(f.q)))) : undefined,
    f.access === 'yes' ? and(eq(users.emailVerified, true), isNull(users.disabledAt)) : f.access === 'waiting' ? and(eq(users.emailVerified, false), isNull(users.disabledAt)) : f.access === 'removed' ? isNotNull(users.disabledAt) : undefined,
    stage && eq(providers.stage, stage), payment && eq(providers.payment, payment), kind && eq(organisations.kind, kind), f.active === 'yes' ? eq(providers.active, true) : f.active === 'no' ? eq(providers.active, false) : undefined,
    f.owner === 'none' ? isNull(providers.ownerId) : f.owner ? eq(providers.ownerId, f.owner === 'me' ? userId : f.owner) : undefined, isCountry(f.country) ? eq(organisations.country, f.country) : undefined);
  return { f, stage, payment, kind, where };
}

export function eventFilter(s: Asked) {
  const f = { q: words80(s.q), who: one(s.who).slice(0, 60), action: one(s.action).slice(0, 60), from: isDay(one(s.from)), to: isDay(one(s.to)) };
  const where = and(f.who ? eq(auditEvents.actorId, f.who) : undefined, f.action ? eq(auditEvents.action, f.action) : undefined, f.from ? gte(auditEvents.createdAt, new Date(f.from)) : undefined, f.to ? lt(auditEvents.createdAt, new Date(addDays(f.to, 1))) : undefined,
    f.q ? or(ilike(users.email, likeText(f.q)), ilike(users.name, likeText(f.q)), sql`${auditEvents.detail}::text ilike ${likeText(f.q)}`, sql`exists (select 1 from app_users s where s.id = ${auditEvents.subjectId} and s.email ilike ${likeText(f.q)})`) : undefined);
  return { f, where };
}
