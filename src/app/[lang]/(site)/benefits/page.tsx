import { PageHead, QuoteBand, Rows } from '@/components/ui';
import { benefits } from '@/content/benefits';
import { pageMeta } from '@/lib/meta';
import { read, type PageParams } from '@/lib/page';

const title = { en: 'What accreditation gives you', ar: 'ماذا يمنحك الاعتماد' };
const lead = { en: 'Practical help with credibility, visibility and the quality of your training. No promises about sales.', ar: 'فائدة عملية في المصداقية والظهور وجودة التدريب، من دون وعود بشأن المبيعات.' };
export const generateMetadata = async ({ params }: PageParams) => pageMeta((await params).lang, '/benefits', title, lead);

export default async function Page({ params }: PageParams) {
  const { lang } = await read(params);
  return (
    <>
      <PageHead lang={lang} title={title} lead={lead} />
      {benefits.map((g, i) => (
        <section className={i % 2 ? 'band wash' : 'band'} key={g.title.en}><div className="wrap split lean">
          <div><h2>{g.title[lang]}</h2><p>{g.intro[lang]}</p></div>
          <Rows rows={g.items.map((b) => [b.name[lang], b.text[lang]])} />
        </div></section>
      ))}
      <QuoteBand lang={lang} />
    </>
  );
}
