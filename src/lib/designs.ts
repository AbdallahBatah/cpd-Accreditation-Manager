import 'server-only';
import { and, desc, eq, inArray, isNull, or } from 'drizzle-orm';
import { isReady, readyDesigns } from '@/content/designs';
import { db } from '@/db';
import { designs } from '@/db/schema';
import { isId } from './applications';
import type { Lang } from './i18n';

/** The HTML of each design named here. Uploaded designs never change after uploading, so old certificates keep their look. */
export async function designHtml(keys: (string | null)[]) {
  const wanted = [...new Set(keys.filter((k): k is string => !!k))]; const out = new Map<string, string>();
  for (const d of readyDesigns) if (d.html && wanted.includes(d.key)) out.set(d.key, d.html);
  const ids = wanted.filter(isId); if (ids.length) for (const d of await db().select({ id: designs.id, html: designs.html }).from(designs).where(inArray(designs.id, ids))) out.set(d.id, d.html);
  return out;
}
/** Whether this provider's certificates may use the design. A preview may also show one that is still waiting. */
export async function mayUse(key: string, providerId: string, preview = false) {
  if (isReady(key)) return true;
  const [d] = isId(key) ? await db().select({ state: designs.state }).from(designs).where(and(eq(designs.id, key), or(isNull(designs.providerId), eq(designs.providerId, providerId)))) : [];
  return !!d && (d.state === 'approved' || preview);
}
/** Ready designs, then approved uploads: those open to everyone and those of the providers named. */
export async function designChoices(lang: Lang, providerIds: string[]) {
  const own = await db().select({ id: designs.id, name: designs.name, providerId: designs.providerId }).from(designs).where(and(eq(designs.state, 'approved'), or(isNull(designs.providerId), providerIds.length ? inArray(designs.providerId, providerIds) : undefined))).orderBy(desc(designs.createdAt));
  return [...readyDesigns.map((d) => ({ id: d.key, name: d.name[lang], providerId: null as string | null, picture: `/templates/${d.key}.webp` })), ...own];
}
