import { LegalPage } from '@/components/LegalPage';
import { legal } from '@/content/legal';
import { pageMeta } from '@/lib/meta';
import { read, type PageParams } from '@/lib/page';

const doc = legal.accessibility;
export const generateMetadata = async ({ params }: PageParams) => pageMeta((await params).lang, '/accessibility', doc.title, doc.lead);
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params);
  return <LegalPage lang={lang} doc={doc} />;
}
