import { verifyLead, verifyTitle, VerifyView } from '@/components/RecordResult';
import { pageMeta } from '@/lib/meta';
import { one, read, type PageParams } from '@/lib/page';

export const generateMetadata = async ({ params }: PageParams) => pageMeta((await params).lang, '/verify', verifyTitle, verifyLead);
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params);
  return <VerifyView lang={lang} reference={one((await searchParams).ref)} />;
}
