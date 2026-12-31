import Link from 'next/link';
import { PageHead, QuoteBand } from '@/components/ui';
import { groups, services } from '@/content/services';
import { pageMeta } from '@/lib/meta';
import { read, type PageParams } from '@/lib/page';

const title = { en: 'Nine accreditation categories', ar: 'فئات الاعتماد التسع' };
const lead = { en: 'Pick the category that matches how people learn with you. Each has its own standard and its own list of evidence.', ar: 'اختر الفئة التي تناسب طريقة التعلّم لديك. لكل فئة معيارها وقائمة أدلتها الخاصة.' };
export const generateMetadata = async ({ params }: PageParams) => pageMeta((await params).lang, '/accreditation', title, lead);

export default async function Page({ params }: PageParams) {
  const { lang, L } = await read(params);
  return (
    <>
      <PageHead lang={lang} title={title} lead={lead} />
      <div className="band">
        <div className="wrap">
          {(Object.keys(groups) as (keyof typeof groups)[]).map((g) => (
            <section className="group" key={g}>
              <h2>{groups[g][lang]}</h2>
              <ul>{services.filter((s) => s.group === g).map((s) => (
                <li key={s.slug}><h3><Link href={`/${lang}/accreditation/${s.slug}`}>{s.name[lang]}</Link></h3><p>{s.summary[lang]}</p></li>
              ))}</ul>
            </section>
          ))}
          <section className="group">
            <h2>{L({ en: 'For individuals', ar: 'للأفراد' })}</h2>
            <ul><li><h3><Link href={`/${lang}/trainer-certification`}>{L({ en: 'Trainer certification', ar: 'اعتماد المدربين' })}</Link></h3>
              <p>{L({ en: 'A personal award that is separate from the nine categories. It does not accredit courses.', ar: 'شهادة شخصية مستقلة عن الفئات التسع، ولا تعتمد الدورات.' })}</p></li></ul>
          </section>
        </div>
      </div>
      <QuoteBand lang={lang} />
    </>
  );
}
