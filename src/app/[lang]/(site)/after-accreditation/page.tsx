import { GuidePage } from '@/components/GuidePage';
import { guides } from '@/content/guides';
import { pageMeta } from '@/lib/meta';
import { read, type PageParams } from '@/lib/page';

const guide = guides.after;
export const generateMetadata = async ({ params }: PageParams) => pageMeta((await params).lang, '/after-accreditation', guide.title, guide.lead);
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params);
  return <GuidePage lang={lang} guide={guide} />;
}
