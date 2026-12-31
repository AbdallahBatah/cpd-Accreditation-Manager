import 'server-only';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { type CertificateExtras, providerSignatures } from '@/db/schema';
import type { T } from './i18n';

export const LIMITS = { trainers: 6, trainer: 70, partner: 120, statement: 240, label: 30, value: 45, signers: 3 };
type Problem = { errors: Record<string, T> };
type Tx = Parameters<Parameters<ReturnType<typeof db>['transaction']>[0]>[0];

const tidy = (v: string) => v.normalize('NFC').replace(/\s+/g, ' ').replace(/\p{C}/gu, '').replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).trim();
/** Letters and signs that the certificate's typefaces can draw. */
export const drawable = (v: string) => /^[\p{Script=Latin}\p{Script=Arabic}\p{M}\d .,'’()/،؛؟!?:;&+%"“”«»–-]+$/u.test(v) && /[\p{L}\d]/u.test(v);
const wrong: T = { en: 'Use Arabic or English letters, numbers and ordinary punctuation.', ar: 'استخدم أحرفاً عربية أو إنجليزية وأرقاماً وعلامات ترقيم عادية.' };
const long = (n: number): T => ({ en: `Up to ${n} characters.`, ar: `حتى ${n} حرفاً.` });

/** Reads the optional additions from the form. Nothing filled in gives null. */
export async function readExtras(d: FormData, providerId: string, tx: Pick<Tx, 'select'> = db()): Promise<CertificateExtras | null | Problem> {
  const said = (k: string) => { const v = d.get(k); return typeof v === 'string' ? v.slice(0, 2000) : ''; };
  const errors: Record<string, T> = {}; const x: CertificateExtras = {};
  const check = (field: string, v: string, most: number) => { if ([...v].length > most) errors[field] = long(most); else if (!drawable(v)) errors[field] = wrong; };
  const trainers = [...new Set(said('trainers').split(/\r?\n/).map(tidy).filter(Boolean))];
  if (trainers.length) { x.trainers = trainers; if (trainers.length > LIMITS.trainers) errors.trainers = { en: `Up to ${LIMITS.trainers} trainers.`, ar: `حتى ${LIMITS.trainers} مدربين.` }; else for (const t of trainers) check('trainers', t, LIMITS.trainer); }
  for (const k of ['partner', 'statement'] as const) { const v = tidy(said(k)); if (v) { x[k] = v; check(k, v, LIMITS[k]); } }
  for (const n of [1, 2, 3]) {
    const label = tidy(said(`label${n}`)), value = tidy(said(`value${n}`));
    if (!label && !value) continue;
    if (!label) errors[`label${n}`] = { en: 'Write what this is.', ar: 'اكتب اسم المعلومة.' }; else check(`label${n}`, label, LIMITS.label);
    if (!value) errors[`value${n}`] = { en: 'Write the information.', ar: 'اكتب المعلومة.' }; else check(`value${n}`, value, LIMITS.value);
    (x.details ??= []).push([label, value]);
  }
  const ids = [...new Set(d.getAll('signers').filter((v): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/.test(v)))];
  if (ids.length > LIMITS.signers) errors.signers = { en: `Choose up to ${LIMITS.signers} signatures.`, ar: `اختر حتى ${LIMITS.signers} تواقيع.` };
  else if (ids.length) {
    const rows = await tx.select({ id: providerSignatures.id, name: providerSignatures.name, role: providerSignatures.role }).from(providerSignatures)
      .where(and(eq(providerSignatures.providerId, providerId), inArray(providerSignatures.id, ids), isNull(providerSignatures.removedAt))).orderBy(asc(providerSignatures.createdAt));
    // Signatures ticked for another provider's course are simply left out.
    if (rows.length) x.signers = rows;
  }
  if (Object.keys(errors).length) return { errors };
  return Object.keys(x).length ? x : null;
}
export const signaturesOf = (providerIds: string[]) => providerIds.length
  ? db().select({ id: providerSignatures.id, providerId: providerSignatures.providerId, name: providerSignatures.name, role: providerSignatures.role, picture: providerSignatures.data }).from(providerSignatures)
    .where(and(inArray(providerSignatures.providerId, providerIds), isNull(providerSignatures.removedAt))).orderBy(asc(providerSignatures.createdAt)).then((l) => l.map(({ picture, ...s }) => ({ ...s, drawn: !!picture })))
  : Promise.resolve([]);
