import 'server-only';
import { and, asc, eq, ilike, isNotNull, isNull, ne, or, sql } from 'drizzle-orm';
import { likeText, pick } from '@/components/Filters';
import { audienceKeys, sectionKeys, useKeys } from '@/content/resource-list';
import { db } from '@/db';
import { providerFiles, providers, resourceItems, resources, resourceState } from '@/db/schema';
import { isId } from './applications';
import type { Asked } from './filters';
import type { T } from './i18n';
import { one } from './page';
import type { Provider } from './providers';

export type Resource = typeof resources.$inferSelect; export type Item = typeof resourceItems.$inferSelect;
const x = (en: string, ar: string): T => ({ en, ar });
export const itemText: Record<Item['state'], T> = { sent: x('Waiting for the provider', 'بانتظار المزوّد'), returned: x('Returned, to be checked', 'أُعيد وبانتظار المراجعة'), accepted: x('Complete', 'مكتمل'), redo: x('To be corrected', 'يحتاج إلى تصحيح') };

/** Documents put in the library before it had sections get an entry of their own. */
export async function adoptOldFiles() {
  await db().execute(sql`insert into library_entries (title, title_ar, description, file_id, audience, use) select f.title, f.title_ar, f.description, f.id, 'accredited', 'read' from provider_files f where f.kind = 'resource' and not exists (select 1 from library_entries r where r.file_id = f.id or r.file_ar_id = f.id)`);
}
export function resourceFilter(s: Asked) {
  const f = { q: one(s.q).trim().slice(0, 80), section: one(s.section), use: one(s.use), audience: one(s.audience), file: one(s.file) }; const section = pick(f.section, sectionKeys), use = pick(f.use, useKeys), audience = pick(f.audience, audienceKeys); const t = f.q && likeText(f.q); const none = and(isNull(resources.fileId), isNull(resources.fileArId));
  return { f, where: and(t ? or(...[resources.title, resources.titleAr, resources.description, resources.descriptionAr, resources.code].map((c) => ilike(c, t))) : undefined, section ? eq(resources.section, section) : undefined, use ? eq(resources.use, use) : undefined, audience ? eq(resources.audience, audience) : undefined, f.file === 'missing' ? and(ne(resources.use, 'upload'), none) : f.file === 'required' ? eq(resources.required, true) : undefined) };
}
export function itemFilter(s: Asked) {
  const f = { q: one(s.q).trim().slice(0, 80), state: one(s.state), provider: isId(one(s.provider)) ? one(s.provider) : '', resource: isId(one(s.resource)) ? one(s.resource) : '' }; const state = pick(f.state, resourceState.enumValues);
  return { f, where: and(f.q ? or(ilike(resources.title, likeText(f.q)), ilike(resources.titleAr, likeText(f.q)), ilike(providers.name, likeText(f.q))) : undefined, state ? eq(resourceItems.state, state) : undefined, f.provider ? eq(resourceItems.providerId, f.provider) : undefined, f.resource ? eq(resourceItems.resourceId, f.resource) : undefined) };
}

const opened = (p: Pick<Provider, 'stage' | 'active'>) => p.active && !['rejected', 'suspended'].includes(p.stage);
/** Everything one provider can see, with what it has done about each. An entry that still needs its file is left out. */
export async function resourcesFor(p: Provider) {
  if (!opened(p)) return []; await adoptOldFiles();
  return db().select({ r: resources, item: resourceItems, returned: { id: providerFiles.id, name: providerFiles.name } }).from(resources).leftJoin(resourceItems, and(eq(resourceItems.resourceId, resources.id), eq(resourceItems.providerId, p.id))).leftJoin(providerFiles, eq(providerFiles.id, resourceItems.fileId))
    .where(and(ne(resources.audience, 'staff'), or(isNotNull(resourceItems.id), eq(resources.audience, 'all'), p.stage === 'accredited' ? eq(resources.audience, 'accredited') : undefined), or(eq(resources.use, 'upload'), isNotNull(resources.fileId), isNotNull(resources.fileArId)))).orderBy(asc(resources.section), asc(resources.createdAt), asc(resources.id));
}
export const mustDo = (x: { r: Resource; item: Item | null }) => (x.r.required || (!!x.item && x.r.use !== 'read')) && x.item?.state !== 'accepted';
/** Whether a provider may open a file from the library. */
export async function mayOpenResource(p: Provider, fileId: string) { return (await resourcesFor(p)).some(({ r }) => r.fileId === fileId || r.fileArId === fileId); }
