import 'server-only';
import { and, count, eq, gte, isNull, ne, sql } from 'drizzle-orm';
import { db } from '@/db';
import { accreditationRecords, certificateBatches, certificates, charges, type chargeBasis } from '@/db/schema';
import type { Lang, T } from './i18n';
import { money, pence } from './money';
import type { Provider } from './providers';
import { periodStart, usedCertificates } from './quota';

type Reader = Pick<ReturnType<typeof db>, 'select'>;
export type Basis = (typeof chargeBasis.enumValues)[number];
const x = (en: string, ar: string): T => ({ en, ar });
export const basisText: Record<Basis, T> = { package: x('A package or one agreed amount', 'باقة أو مبلغ متفق عليه'), certificates: x('For each certificate', 'عن كل شهادة'), batches: x('For each batch of certificates', 'عن كل دفعة شهادات'), courses: x('For each course', 'عن كل دورة'), learners: x('For each learner', 'عن كل متدرب') };
export const unitText: Record<Exclude<Basis, 'package'>, T> = { certificates: x('certificates', 'شهادة'), batches: x('batches of certificates', 'دفعة شهادات'), courses: x('courses', 'دورة'), learners: x('learners', 'متدرب') };
/** Companies added before this choice existed keep the certificate fee they had. */
export const basisOf = (p: Pick<Provider, 'chargeBy' | 'billing'>): Basis => p.chargeBy ?? (p.billing === 'per_certificate' ? 'certificates' : p.billing === 'per_batch' ? 'batches' : 'package');
export const billingFor = (b: Basis): Provider['billing'] => (b === 'certificates' ? 'per_certificate' : b === 'batches' ? 'per_batch' : 'free');

export async function usedCourses(p: Provider, tx: Reader = db()) {
  const [r] = await tx.select({ n: count() }).from(accreditationRecords).where(and(eq(accreditationRecords.providerId, p.id), ne(accreditationRecords.status, 'withdrawn'), gte(accreditationRecords.issuedOn, periodStart(p)))); return r.n;
}
/** People, not certificates: someone with three certificates counts once. */
export async function usedLearners(p: Provider, tx: Reader = db()) {
  const [r] = await tx.select({ n: sql<number>`count(distinct lower(${certificates.learner}))::int` }).from(certificates).where(and(eq(certificates.providerId, p.id), ne(certificates.status, 'replaced'), gte(certificates.issuedOn, periodStart(p)))); return r.n;
}
async function usedBatches(p: Provider, tx: Reader = db()) {
  const [r] = await tx.select({ n: sql<number>`count(distinct ${certificates.batchId})::int` }).from(certificates).innerJoin(certificateBatches, eq(certificateBatches.id, certificates.batchId)).where(and(eq(certificates.providerId, p.id), ne(certificates.status, 'replaced'), gte(certificates.issuedOn, periodStart(p)))); return r.n;
}
export const usedOf = (p: Provider, b: Exclude<Basis, 'package'>, tx: Reader = db()) => (b === 'certificates' ? usedCertificates(p, tx) : b === 'batches' ? usedBatches(p, tx) : b === 'courses' ? usedCourses(p, tx) : usedLearners(p, tx));

/** What was used in this accreditation year and is not on the list of amounts yet. Null when nothing is charged by use. */
export async function toCharge(p: Provider, tx: Reader = db()) {
  const basis = basisOf(p); if (basis === 'package' || !p.unitPrice) return null;
  const used = await usedOf(p, basis, tx); const start = periodStart(p);
  const [b] = await tx.select({ n: sql<number>`coalesce(sum(${charges.units}), 0)::int` }).from(charges).where(and(eq(charges.providerId, p.id), eq(charges.basis, basis), eq(charges.period, start), isNull(charges.removedAt)));
  const units = Math.max(0, used - b.n); return { basis, used, charged: b.n, units, start, amount: units * pence(p.unitPrice), currency: p.unitCurrency ?? 'GBP' };
}

/** Used and left, for the staff and for the company itself. */
export async function planFacts(p: Provider, lang: Lang): Promise<[string, string][]> {
  const say = (en: string, ar: string) => (lang === 'ar' ? ar : en); const [certs, courses, people] = await Promise.all([usedCertificates(p), usedCourses(p), usedLearners(p)]); const basis = basisOf(p);
  const left = (used: number, most: number | null) => (most === null ? say(`${used}, no limit`, `${used}، بلا حد`) : say(`${used} of ${most}, ${Math.max(0, most - used)} left`, `${used} من ${most}، والمتبقي ${Math.max(0, most - used)}`));
  return [[say('Payment method', 'طريقة المحاسبة'), `${p.packageName && basis === 'package' ? p.packageName : basisText[basis][lang]}${basis !== 'package' && p.unitPrice ? `: ${money(pence(p.unitPrice), p.unitCurrency ?? 'GBP', lang)}` : ''}`],
    [say('Certificates', 'الشهادات'), left(certs, p.certLimit)], [say('Courses', 'الدورات'), left(courses, p.courseLimit)], [say('Learners', 'المتدربون'), left(people, p.peopleLimit)],
    ...(p.learnerLimit ? [[say('Certificates for one learner', 'شهادات المتدرب الواحد'), say(`up to ${p.learnerLimit}`, `حتى ${p.learnerLimit}`)] as [string, string]] : [])];
}
