import { verifyLead, verifyTitle, VerifyView } from '@/components/RecordResult';
import { pageMeta } from '@/lib/meta';
import { read, type PageParams } from '@/lib/page';

export const dynamic = 'force-dynamic';
type P = PageParams<{ reference: string }>;
export const generateMetadata = async ({ params }: P) => ({ ...await pageMeta((await params).lang, '/verify', verifyTitle, verifyLead), robots: { index: false } });

/** The address a QR code points to. */
export default async function Page({ params }: P) {
  const { lang } = await read(params);
  let reference = (await params).reference;
  try { reference = decodeURIComponent(reference); } catch { /* keep the raw text */ }
  return <VerifyView lang={lang} reference={reference} />;
}
