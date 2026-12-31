import 'server-only';
import { randomBytes } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { accreditationRecords, type CertificateExtras, certificateBatches, certificates, providers } from '@/db/schema';
import { audit } from './audit';
import type { T } from './i18n';
import { issueBlock, today, type Provider } from './providers';
import { usedByLearner, usedCertificates, usedForCourse } from './quota';
import { usedLearners } from './charging';
import { currentStatus } from './records';
import { readCsv, readXlsx } from './sheet';

export type Certificate = typeof certificates.$inferSelect;
type Course = typeof accreditationRecords.$inferSelect;
export const MAX_NAMES = 1000;
export const certificateStatusText: Record<Certificate['status'], T> = {
  issued: { en: 'Genuine', ar: 'صحيحة' }, replaced: { en: 'Replaced', ar: 'مستبدلة' }, revoked: { en: 'Revoked', ar: 'ملغاة' },
};

const letters = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** Random, so that nobody can find other people's certificates by counting. */
export const newCertificateNumber = () => `CERT-${[...randomBytes(12)].map((b) => letters[b & 31]).join('')}`;
export const isCertificateNumber = (v: string) => /^CERT-[0-9A-Z]{12}$/.test(v);

export const tidyName = (v: string) => v.normalize('NFC').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim();
/** The certificate's typefaces cover Latin and Arabic writing. */
export const printable = (v: string) => /^[\p{Script=Latin}\p{Script=Arabic}\p{M}\d .,'’()/،-]+$/u.test(v) && /\p{L}/u.test(v);
export const sameName = (v: string) => tidyName(v).toLocaleLowerCase('en');
/** Enough for someone holding the certificate to compare, without publishing the full name. */
export const partName = (v: string) => { const [first, ...rest] = v.split(' '); return [first, ...rest.slice(-1).map((w) => `${[...w][0]}.`)].join(' '); };

const latin = (v: string) => v.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace('٫', '.').trim();
const nameHeads = ['name', 'full name', 'trainee', 'trainee name', 'student name', 'learner', 'learner name', 'الاسم', 'الاسم الكامل', 'اسم المتدرب', 'اسم الطالب', 'المتدرب'];
const hourHeads = ['hours', 'cpd hours', 'الساعات', 'ساعات', 'عدد الساعات', 'ساعات cpd'];
const head = (v: string | undefined) => (v ?? '').trim().toLowerCase().replace(/_/g, ' ');
const mailHeads = ['email', 'e-mail', 'email address', 'mail', 'البريد', 'البريد الإلكتروني', 'الايميل', 'الإيميل', 'ايميل'];
export type Entry = { name: string; hours: string; email: string };

function fromRows(all: string[][]): Entry[] {
  let rows = all.filter((r) => r.some((c) => c?.trim())); let n = 0, h = 1, m = 2;
  if (rows[0]?.some((c) => nameHeads.includes(head(c)))) { n = rows[0].findIndex((c) => nameHeads.includes(head(c))); h = rows[0].findIndex((c) => hourHeads.includes(head(c))); m = rows[0].findIndex((c) => mailHeads.includes(head(c))); rows = rows.slice(1); }
  return rows.map((r) => ({ name: tidyName(r[n] ?? ''), hours: latin(r[h] ?? ''), email: tidyName(r[m] ?? '').replace(/^mailto:/i, '').toLowerCase() })).filter((e) => e.name);
}
/** Reads an Excel or CSV file. Throws when it cannot be understood. */
export const fromFile = (name: string, data: Buffer) => fromRows(/\.xls[xm]$/i.test(name) ? readXlsx(data, MAX_NAMES + 2) : readCsv(data, MAX_NAMES + 2));
/** One name on each line. An email address and different hours may follow, after tabs or commas. */
export const fromText = (v: string): Entry[] => fromRows(v.split(/\r?\n/).slice(0, MAX_NAMES + 2).map((l) => {
  let rest = l, email = '', hours = '';
  for (let i = 0; i < 2; i++) {
    const a = /^(.*?)(?:\t|[,،;؛]|\s)\s*<?([^\s,،;؛<>]+@[^\s,،;؛<>]+)>?\s*$/.exec(rest); if (a && !email) { [, rest, email] = a; rest = rest.replace(/[\s,،;؛]+$/, ''); continue; }
    const b = /^(.*?)(?:\t|[,،])\s*([\d٠-٩.٫]+)\s*$/.exec(rest); if (b && !hours) [, rest, hours] = b;
  }
  return [rest, hours, email];
}));

export type IssueRequest = { key: string; actorId: string; staff: boolean; providerId: string; recordId: string; startedOn: string; completedOn: string; days: string; hours: string; entries: Entry[]; extras: CertificateExtras | null; template?: string | null; send?: boolean };
export type IssueProblem = { field?: 'recordId' | 'startedOn' | 'days' | 'completedOn' | 'hours' | 'names'; text: T };
const no = (en: string, ar: string, field?: IssueProblem['field']) => ({ problem: { field, text: { en, ar } } });

/** Issues every certificate in the list, or none of them. */
export async function issue(q: IssueRequest): Promise<{ batchId: string; issued: number; skipped: number } | { problem: IssueProblem }> {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(q.key)) return no('Refresh the page and try again.', 'حدّث الصفحة وحاول مرة أخرى.');
  return db().transaction(async (tx) => {
    // Locked, so a suspension or a second person cannot slip in between the checks and the certificates.
    const [p] = await tx.select().from(providers).where(eq(providers.id, q.providerId)).for('update');
    const [r] = await tx.select().from(accreditationRecords).where(and(eq(accreditationRecords.id, q.recordId), eq(accreditationRecords.providerId, q.providerId))).for('share');
    const [before] = await tx.select().from(certificateBatches).where(eq(certificateBatches.id, q.key));
    if (before) return before.providerId === q.providerId ? { batchId: before.id, issued: 0, skipped: before.skipped } : no('Refresh the page and try again.', 'حدّث الصفحة وحاول مرة أخرى.');
    if (!p || !r) return no('Choose a course.', 'اختر الدورة.', 'recordId');
    const block = q.staff ? null : issueBlock(p);
    if (block) return { problem: { text: block } };
    const now = currentStatus(r.status, r.expiresOn);
    // Staff may add certificates for training that finished while the accreditation was still valid.
    if (now !== 'active' && !(q.staff && now === 'expired')) return no('This course is not currently accredited.', 'هذه الدورة غير معتمدة حالياً.', 'recordId');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(q.completedOn) || Number.isNaN(Date.parse(q.completedOn))) return no('Choose the date.', 'اختر التاريخ.', 'completedOn');
    if (q.completedOn > today()) return no('The date cannot be in the future.', 'لا يمكن أن يكون التاريخ في المستقبل.', 'completedOn');
    if (q.completedOn < r.issuedOn || q.completedOn > r.expiresOn) return no(`The course was accredited from ${r.issuedOn} to ${r.expiresOn}. Choose a date in that time.`, `كانت الدورة معتمدة من ${r.issuedOn} إلى ${r.expiresOn}. اختر تاريخاً ضمن هذه المدة.`, 'completedOn');

    if (!/^\d{4}-\d{2}-\d{2}$/.test(q.startedOn) || Number.isNaN(Date.parse(q.startedOn))) return no('Choose the date the training started.', 'اختر تاريخ بدء التدريب.', 'startedOn');
    if (q.startedOn > q.completedOn) return no('The start cannot be after the end.', 'لا يمكن أن يكون البدء بعد الانتهاء.', 'startedOn');
    const span = Math.round((Date.parse(q.completedOn) - Date.parse(q.startedOn)) / 86_400_000) + 1; const days = q.days ? Number(latin(q.days)) : null;
    if (days !== null && !(Number.isInteger(days) && days > 0 && days <= span)) return no(`These dates cover ${span} days. Enter a whole number up to that.`, `بين التاريخين ${span} يوم. أدخل عدداً صحيحاً لا يتجاوزه.`, 'days');

    if (!q.entries.length) return no('Enter at least one name.', 'أدخل اسماً واحداً على الأقل.', 'names');
    if (q.entries.length > MAX_NAMES) return no(`Up to ${MAX_NAMES} names at a time.`, `حتى ${MAX_NAMES} اسم في المرة الواحدة.`, 'names');
    const most = r.cpdHours ? Number(r.cpdHours) : null;
    const usable = (h: number) => h > 0 && Number.isInteger(h * 4) && h <= most!;
    // A course without approved hours never shows any on its certificates.
    const usual = most === null ? null : q.hours ? Number(latin(q.hours)) : most;
    if (usual !== null && !usable(usual)) return no(`Enter up to ${most} hours, in quarters.`, `أدخل حتى ${most} ساعة، بأرباع الساعة.`, 'hours');
    const have = new Set((await tx.select({ n: certificates.learner }).from(certificates).where(and(eq(certificates.recordId, r.id), eq(certificates.completedOn, q.completedOn), inArray(certificates.status, ['issued'])))).map((c) => sameName(c.n)));
    const rows: (typeof certificates.$inferInsert)[] = []; let skipped = 0;
    for (const e of q.entries) {
      if (e.name.length > 100 || !printable(e.name)) return no(`Check this name: "${e.name.slice(0, 60)}". Names can use English or Arabic letters.`, `راجع هذا الاسم: «${e.name.slice(0, 60)}». تُكتب الأسماء بأحرف عربية أو إنجليزية.`, 'names');
      if (e.email && !(e.email.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.email))) return no(`Check the email address of ${e.name}: "${e.email.slice(0, 80)}".`, `راجع بريد ${e.name}: «${e.email.slice(0, 80)}».`, 'names');
      const own = most !== null && e.hours ? Number(e.hours) : usual;
      if (own !== null && !usable(own)) return no(`Check the hours for ${e.name}. The most allowed is ${most}.`, `راجع ساعات ${e.name}. الحد الأقصى ${most}.`, 'names');
      if (have.has(sameName(e.name))) { skipped++; continue; }
      have.add(sameName(e.name));
      rows.push({ number: newCertificateNumber(), batchId: q.key, providerId: p.id, recordId: r.id, learner: e.name, hours: own === null ? null : String(own), title: r.title, provider: p.name, reference: r.reference, startedOn: q.startedOn, completedOn: q.completedOn, days, issuedOn: today(), paid: p.billing === 'free', extras: q.extras, template: q.template ?? null, learnerEmail: e.email || null, emailWanted: !!(e.email && q.send) });
    }
    if (!rows.length) return no('Everyone on this list already has a certificate for this course and date.', 'كل من في القائمة لديه شهادة لهذه الدورة وهذا التاريخ.', 'names');
    if (p.certLimit !== null) { const left = p.certLimit - await usedCertificates(p, tx); if (rows.length > left) return no(`This list has ${rows.length} certificates, and ${Math.max(0, left)} are left in the current accreditation year.`, `في القائمة ${rows.length} شهادة، والمتبقي في سنة الاعتماد الحالية ${Math.max(0, left)}.`, 'names'); }
    if (r.certLimit !== null) { const left = r.certLimit - await usedForCourse(r.id, tx); if (rows.length > left) return no(`This list has ${rows.length} certificates, and ${Math.max(0, left)} are left for this course.`, `في القائمة ${rows.length} شهادة، والمتبقي لهذه الدورة ${Math.max(0, left)}.`, 'names'); }
    if (p.learnerLimit !== null) { const had = await usedByLearner(p, rows.map((x) => x.learner.toLowerCase()), tx); const over = rows.find((x) => (had.get(x.learner.toLowerCase()) ?? 0) >= p.learnerLimit!); if (over) return no(`${over.learner} already has ${p.learnerLimit} certificates in the current accreditation year, which is the limit for one person.`, `لدى ${over.learner} ${p.learnerLimit} شهادة في سنة الاعتماد الحالية، وهو الحد الأقصى للشخص الواحد.`, 'names'); }
    if (p.peopleLimit !== null) { const known = await usedByLearner(p, rows.map((x) => x.learner.toLowerCase()), tx); const fresh = rows.filter((x) => !known.has(x.learner.toLowerCase())).length, left = p.peopleLimit - await usedLearners(p, tx); if (fresh > left) return no(`This list has ${fresh} new learners, and ${Math.max(0, left)} are left in the current accreditation year.`, `في القائمة ${fresh} متدرب جديد، والمتبقي في سنة الاعتماد الحالية ${Math.max(0, left)}.`, 'names'); }
    await tx.insert(certificateBatches).values({ id: q.key, providerId: p.id, recordId: r.id, issuedBy: q.actorId, skipped });
    for (let i = 0; i < rows.length; i += 200) await tx.insert(certificates).values(rows.slice(i, i + 200));
    if (!q.staff && (p.template ?? null) !== (q.template ?? null)) await tx.update(providers).set({ template: q.template ?? null }).where(eq(providers.id, p.id));
    await audit({ actorId: q.actorId, action: 'certificate.issued', subjectId: q.key, detail: { provider: p.name, course: r.reference, count: rows.length, ...(q.extras && { added: Object.keys(q.extras) }) } }, tx);
    return { batchId: q.key, issued: rows.length, skipped };
  });
}

export async function findCertificate(number: string) {
  const [row] = await db().select({ c: certificates, r: accreditationRecords }).from(certificates).innerJoin(accreditationRecords, eq(accreditationRecords.id, certificates.recordId)).where(eq(certificates.number, number));
  return row ? { ...row.c, learner: partName(row.c.learner), course: currentStatus(row.r.status, row.r.expiresOn) } : null;
}
export type { Course, Provider };
