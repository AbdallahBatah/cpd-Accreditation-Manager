import 'server-only';
import { randomInt } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { memberships, organisations, providers, users } from '@/db/schema';
import type { T } from './i18n';
import { mailReady, sendMail } from './mail';

export type Provider = typeof providers.$inferSelect;
type Tx = Pick<ReturnType<typeof db>, 'select' | 'insert' | 'update'>;
const x = (en: string, ar: string): T => ({ en, ar });

export const stageText: Record<Provider['stage'], T> = {
  applied: x('Applied', 'مقدّم طلب'), pending_payment: x('Waiting for payment', 'بانتظار الدفع'), active: x('Preparing courses', 'يجهّز دوراته'),
  accredited: x('Accredited', 'معتمد'), suspended: x('Suspended', 'معلّق'), rejected: x('Rejected', 'مرفوض'),
};
export const paymentText: Record<Provider['payment'], T> = { paid: x('Paid', 'دفع'), due: x('Not paid', 'لم يدفع') };
export const billingText: Record<Provider['billing'], T> = { free: x('Certificates included', 'الشهادات مشمولة'), per_certificate: x('Charged per certificate', 'رسوم على كل شهادة'), per_batch: x('Charged per batch', 'رسوم على كل دفعة') };

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());
export const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** One year less a day: the last day on which the accreditation is valid. */
export const yearFrom = (d: string) => { const e = new Date(`${d}T00:00:00Z`); e.setUTCFullYear(e.getUTCFullYear() + 1); return addDays(e.toISOString().slice(0, 10), -1); };

/** Why this provider cannot issue certificates now, or null when it can. */
export function issueBlock(p: Provider): T | null {
  if (!p.active) return x('The provider account is not active. Please contact us.', 'حساب المزوّد غير نشط. يرجى التواصل معنا.');
  if (p.stage === 'suspended') return x('The accreditation is suspended, so certificates cannot be issued.', 'الاعتماد معلّق، فلا يمكن إصدار الشهادات.');
  if (p.stage !== 'accredited') return x('Certificates can be issued once the provider is accredited.', 'يمكن إصدار الشهادات بعد حصول المزوّد على الاعتماد.');
  if (p.payment === 'due') return x('A payment is due. Certificates can be issued once it is settled.', 'توجد دفعة مستحقة. يمكن إصدار الشهادات بعد سدادها.');
  if (!p.accreditedUntil || p.accreditedUntil < today()) return x('The accreditation has ended. It needs to be renewed before issuing certificates.', 'انتهى الاعتماد، ويجب تجديده قبل إصدار الشهادات.');
  return null;
}

/** Suggested for a course. The form lets staff change it. */
export const newCourseReference = () => `ICPD-${today().slice(0, 4)}-${String(randomInt(1_000_000)).padStart(6, '0')}`;

/** Notices start 90 days before the end (policy ICPD-011), and renewal opens on the same day. */
export const RENEW_DAYS = 90;
export const renewFrom = (until: string) => addDays(until, -RENEW_DAYS);

const latin: Record<string, string> = { ا: 'A', أ: 'A', إ: 'I', آ: 'A', ء: 'A', ع: 'A', ى: 'A', ب: 'B', ت: 'T', ط: 'T', ث: 'TH', ج: 'J', ح: 'H', ه: 'H', ة: 'H', خ: 'KH', د: 'D', ض: 'D', ذ: 'DH', ر: 'R', ز: 'Z', ظ: 'Z', س: 'S', ص: 'S', ش: 'SH', غ: 'GH', ف: 'F', ق: 'Q', ك: 'K', ل: 'L', م: 'M', ن: 'N', و: 'W', ؤ: 'W', ي: 'Y', ئ: 'Y' };
/** The first two letters of the name in English letters. An Arabic name is spelled out, without "company" or "institution" in front. */
export function nameLetters(name: string) {
  const plain = name.trim().replace(/^(شركة|مؤسسة)\s+/, '').replace(/^ال(?=[\u0621-\u064A]{2})/, '');
  const letters = [...plain.replace(/[\u0621-\u064A]/g, (c) => latin[c] ?? '').normalize('NFD').toUpperCase()].filter((c) => /[A-Z]/.test(c));
  return letters.length > 1 ? letters.slice(0, 2).join('') : `${letters[0] ?? 'C'}${letters.length ? 'X' : 'P'}`;
}

/** Such as RE-2026-483920. Tries again in the rare case that another provider already has the number. */
export async function newProviderNumber(name: string, year: string, tx: Pick<Tx, 'select'> = db()) {
  for (;;) {
    const number = `${nameLetters(name)}-${year}-${String(randomInt(100_000, 1_000_000))}`;
    const [other] = await tx.select({ id: providers.id }).from(providers).where(eq(providers.number, number));
    if (!other) return number;
  }
}

/** What becoming accredited fills in, without replacing anything already set. */
export const accreditedValues = async (p: Provider, from = today(), tx?: Pick<Tx, 'select'>) => {
  const accreditedOn = p.accreditedOn ?? from;
  return { stage: 'accredited' as const, number: p.number ?? await newProviderNumber(p.name, accreditedOn.slice(0, 4), tx), accreditedOn, accreditedUntil: p.accreditedUntil ?? yearFrom(accreditedOn) };
};

/** Every client account is also in the list of providers, starting as "applied". */
export async function addProviderFor(org: typeof organisations.$inferSelect, tx: Tx = db(), more: { ownerId?: string; referredBy?: string } = {}) {
  await tx.insert(providers).values({ name: org.legalName, country: org.country, website: org.website, phone: org.phone, kind: org.kind, organisationId: org.id, ...more }).onConflictDoNothing();
}
export async function providerOf(organisationId: string) {
  const [p] = await db().select().from(providers).where(eq(providers.organisationId, organisationId));
  return p as Provider | undefined;
}
export async function tellAccredited(organisationId: string | null) {
  if (!organisationId || !mailReady()) return;
  const owners = await db().select({ email: users.email, name: users.name, language: users.language }).from(memberships).innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.organisationId, organisationId), eq(memberships.role, 'owner'), isNull(memberships.revokedAt), isNull(users.disabledAt), eq(users.emailVerified, true)));
  for (const o of owners) await sendMail('accredited', o, '/account/certificates');
}
