import { asc, count, eq } from 'drizzle-orm';
import Link from 'next/link';
import { ProviderForm } from '@/components/RecordForms';
import { countryName, isCountry } from '@/content/countries';
import { db } from '@/db';
import { accreditationRecords, providers } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/providers');
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  await requireFull(lang);
  const rows = await db().select({ p: providers, n: count(accreditationRecords.id) }).from(providers).leftJoin(accreditationRecords, eq(accreditationRecords.providerId, providers.id)).groupBy(providers.id).orderBy(asc(providers.name));
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Providers', 'المزوّدون')}</h1>
      <p style={{ marginBottom: '1.6rem' }}>{say('A provider appears in the public directory when it is marked as shown and has at least one accredited activity.', 'يظهر المزوّد في الدليل العام إذا فعّلت إظهاره وكان له نشاط معتمد واحد على الأقل.')}</p>
      {!rows.length ? <p>{say('No providers yet. Add the first one below.', 'لا يوجد مزوّدون بعد. أضف الأول أدناه.')}</p> : <div className="scroll" tabIndex={0} role="region" aria-label={say('Providers', 'المزوّدون')}><table>
        <thead><tr><th>{say('Name', 'الاسم')}</th><th>{say('Country', 'البلد')}</th><th>{say('Accredited courses', 'الدورات المعتمدة')}</th><th>{say('Directory', 'الدليل')}</th></tr></thead>
        <tbody>{rows.map(({ p, n }) => <tr key={p.id}><td><b><Link href={`/${lang}/staff/providers/${p.id}`}><bdi>{(lang === 'ar' && p.nameAr) || p.name}</bdi></Link></b></td><td>{isCountry(p.country) ? countryName(p.country, lang) : p.country}</td><td>{n}</td><td>{p.listed ? say('Shown', 'ظاهر') : say('Hidden', 'مخفي')}</td></tr>)}</tbody>
      </table></div>}
      <div className="group" style={{ marginTop: '2.5rem' }}><h2>{say('Add a provider', 'إضافة مزوّد')}</h2><ProviderForm lang={lang} /></div>
    </div></section>
  );
}
