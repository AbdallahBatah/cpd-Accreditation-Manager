import 'server-only';
import { inArray } from 'drizzle-orm';
import { db } from '@/db';
import { siteSettings } from '@/db/schema';

/** Numbers the administrator sets. A referral discount stays off until a percentage is entered. */
export const ruleDefaults = { renewDays: '90, 30, 10, 7', soonDays: '7, 1', lateDays: '1, 7, 14, 30', referralPercent: '0', referralMax: '50', welcomePercent: '0' };
export type RuleKey = keyof typeof ruleDefaults;
type Reader = Pick<ReturnType<typeof db>, 'select'>;
export const readDays = (v: string) => [...new Set(v.split(/[^\d]+/).filter(Boolean).map(Number))].filter((n) => n > 0 && n <= 365).sort((a, b) => a - b);

export async function rules(tx: Reader = db()) {
  const keys = Object.keys(ruleDefaults) as RuleKey[]; const rows = await tx.select().from(siteSettings).where(inArray(siteSettings.key, keys));
  const text = Object.fromEntries(keys.map((k) => [k, rows.find((r) => r.key === k)?.value ?? ruleDefaults[k]])) as Record<RuleKey, string>;
  return { text, renew: readDays(text.renewDays), soon: readDays(text.soonDays), late: readDays(text.lateDays), percent: Number(text.referralPercent) || 0, most: Number(text.referralMax) || 0, welcome: Number(text.welcomePercent) || 0 };
}
