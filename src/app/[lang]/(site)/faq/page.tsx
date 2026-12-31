import Link from 'next/link';
import { PageHead } from '@/components/ui';
import { faqs } from '@/content/faq';
import { entries } from '@/lib/content';
import { pageMeta } from '@/lib/meta';
import { read, type PageParams } from '@/lib/page';

const title = { en: 'Questions and answers', ar: 'أسئلة وأجوبة' };
const lead = { en: 'Straight answers on what accreditation covers, how decisions are made and what happens afterwards.', ar: 'إجابات مباشرة عمّا يغطيه الاعتماد وكيف تُتخذ القرارات وما الذي يحدث بعدها.' };
export const generateMetadata = async ({ params }: PageParams) => pageMeta((await params).lang, '/faq', title, lead);

export default async function Page({ params }: PageParams) {
  const { lang, L } = await read(params);
  return (
    <>
      <PageHead lang={lang} title={title} lead={lead} />
      <section className="band"><div className="wrap split lean">
        <div><h2>{L({ en: 'Something else?', ar: 'لديك سؤال آخر؟' })}</h2><p>{L({ en: 'Write to us in English or Arabic.', ar: 'راسلنا بالعربية أو الإنجليزية.' })}</p><div className="actions"><Link className="btn" href={`/${lang}/contact?type=question`}>{L({ en: 'Ask a question', ar: 'اطرح سؤالاً' })}</Link></div></div>
        <div className="faq">{faqs.map((f) => <details key={f.q.en}><summary>{f.q[lang]}</summary><p>{f.a[lang]}</p></details>)}
          {entries('question').map((e) => <details key={e.id}><summary>{lang === 'ar' ? e.titleAr : e.titleEn}</summary><p style={{ whiteSpace: 'pre-line' }}>{lang === 'ar' ? e.bodyAr : e.bodyEn}</p></details>)}</div>
      </div></section>
    </>
  );
}
