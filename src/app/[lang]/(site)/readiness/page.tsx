import { Checklist } from '@/components/Checklist';
import { PageHead, QuoteBand } from '@/components/ui';
import { serviceBySlug, services } from '@/content/services';
import { pageMeta } from '@/lib/meta';
import { one, read, type PageParams } from '@/lib/page';

const title = { en: 'Evidence checklist', ar: 'قائمة الأدلة المطلوبة' };
const lead = { en: 'Choose a category and tick off what you already have before you apply.', ar: 'اختر الفئة وحدد ما لديك بالفعل قبل التقديم.' };
export const generateMetadata = async ({ params }: PageParams) => pageMeta((await params).lang, '/readiness', title, lead);

export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params);
  const slug = one((await searchParams).category);
  return (
    <>
      <PageHead lang={lang} title={title} lead={lead} />
      <section className="band"><div className="wrap"><Checklist key={slug} lang={lang} services={services} initial={serviceBySlug(slug)?.slug ?? services[0].slug} /></div></section>
      <QuoteBand lang={lang} />
    </>
  );
}
