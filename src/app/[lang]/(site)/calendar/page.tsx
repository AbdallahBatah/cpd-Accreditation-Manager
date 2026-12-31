import Link from 'next/link';
import { Filters, isDay } from '@/components/Filters';
import { Agenda } from '@/components/OfferParts';
import { PageHead } from '@/components/ui';
import { words } from '@/lib/form';
import { pageMeta } from '@/lib/meta';
import { one, read, type PageParams } from '@/lib/page';
import { upcoming } from '@/lib/public-pages';

export const dynamic = 'force-dynamic';
const title = { en: 'Course calendar', ar: 'تقويم الدورات' };
const lead = { en: 'Coming dates of accredited courses. Providers add these dates themselves, and you book with them directly.', ar: 'مواعيد الدورات المعتمدة القادمة. يضيف المزوّدون هذه المواعيد بأنفسهم، ويتم الحجز معهم مباشرة.' };
export const generateMetadata = async ({ params }: PageParams) => pageMeta((await params).lang, '/calendar', title, lead);
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const s = await searchParams; const q = one(s.q).trim().slice(0, 80), how = one(s.how), from = isDay(one(s.from));
  const rows = await upcoming({ q, from, online: how === 'online' ? true : how === 'place' ? false : undefined });
  return <><PageHead lang={lang} title={title} lead={lead} /><section className="band"><div className="wrap">
    <Filters lang={lang} path={`/${lang}/calendar`} items={[{ name: 'q', label: say('Course, provider or city', 'الدورة أو المزوّد أو المدينة'), value: q }, { name: 'how', label: say('Delivery', 'طريقة التقديم'), value: how, options: [['place', say('In person', 'حضورياً')], ['online', say('Online', 'عن بُعد')]] }, { name: 'from', label: say('From', 'من تاريخ'), value: from, type: 'date' }]} />
    {rows.length ? <Agenda lang={lang} rows={rows} /> : <div className="split lean"><h2>{q || how || from ? say('No dates match', 'لا توجد مواعيد مطابقة') : say('No dates have been added yet', 'لم تُضف مواعيد بعد')}</h2><div><p>{say('You can still look through the accredited providers and their courses.', 'يمكنك تصفح المزوّدين المعتمدين ودوراتهم.')}</p><p><Link href={`/${lang}/providers`}>{say('Provider directory', 'دليل المزوّدين')}</Link></p></div></div>}
  </div></section></>;
}
