import { count, desc, eq, sql } from 'drizzle-orm';
import Link from 'next/link';
import { ExportLinks } from '@/components/ExportLinks';
import { Filters, PER_PAGE, pageOf, Pages } from '@/components/Filters';
import { ItemTable } from '@/components/ItemTable';
import { nameOf } from '@/components/ResourceParts';
import { db } from '@/db';
import { providerFiles, providers, resourceItems, resources, resourceState } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { itemFilter, itemText } from '@/lib/resources';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/library');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); await requireFull(lang); const s = await searchParams; const { f, where } = itemFilter(s); const page = pageOf(one(s.page)); const path = `/${lang}/staff/library/returned`;
  const [rows, [n], who, what] = await Promise.all([db().select({ i: resourceItems, name: providers.name, title: resources.title, titleAr: resources.titleAr, file: providerFiles.name }).from(resourceItems).innerJoin(providers, eq(providers.id, resourceItems.providerId)).innerJoin(resources, eq(resources.id, resourceItems.resourceId)).leftJoin(providerFiles, eq(providerFiles.id, resourceItems.fileId)).where(where).orderBy(sql`${resourceItems.state} <> 'returned'`, desc(sql`coalesce(${resourceItems.returnedAt}, ${resourceItems.sentAt})`)).limit(PER_PAGE).offset((page - 1) * PER_PAGE), db().select({ n: count() }).from(resourceItems).innerJoin(providers, eq(providers.id, resourceItems.providerId)).innerJoin(resources, eq(resources.id, resourceItems.resourceId)).where(where), db().selectDistinct({ id: providers.id, name: providers.name }).from(providers).innerJoin(resourceItems, eq(resourceItems.providerId, providers.id)).orderBy(providers.name), db().selectDistinct({ id: resources.id, title: resources.title, titleAr: resources.titleAr }).from(resources).innerJoin(resourceItems, eq(resourceItems.resourceId, resources.id)).orderBy(resources.title)]);
  return <section className="band sheet"><div className="wrap"><p><Link href={`/${lang}/staff/library`}>{say('Resources and templates', 'الموارد والقوالب')}</Link></p><h1 className="acct-title">{say('Sent to and returned by providers', 'المُرسل إلى المزوّدين والمُعاد منهم')}</h1>
    <Filters lang={lang} path={path} items={[{ name: 'q', label: say('Document or company', 'المستند أو الشركة'), value: f.q }, { name: 'state', label: say('Status', 'الحالة'), value: f.state, options: resourceState.enumValues.map((v) => [v, itemText[v][lang]]) }, { name: 'provider', label: say('Company', 'الشركة'), value: f.provider, options: who.map((p) => [p.id, p.name]) }, { name: 'resource', label: say('Document', 'المستند'), value: f.resource, options: what.map((r) => [r.id, nameOf(r, lang)]) }]} />
    <ExportLinks lang={lang} list="resource-items" query={f} />{rows.length ? <ItemTable lang={lang} rows={rows} titled /> : <p>{say('Nothing here.', 'لا يوجد شيء هنا.')}</p>}<Pages lang={lang} path={path} query={f} page={page} total={n.n} /></div></section>;
}
