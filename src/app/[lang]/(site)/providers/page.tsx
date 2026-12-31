import Link from 'next/link';
import { statusText } from '@/components/RecordResult';
import { PageHead } from '@/components/ui';
import { pageMeta } from '@/lib/meta';
import { read, type PageParams } from '@/lib/page';
import { providerPath } from '@/lib/public-pages';
import { listProviders } from '@/lib/records';

export const dynamic = 'force-dynamic';
const title = { en: 'Provider directory', ar: 'دليل المزوّدين' };
const lead = { en: 'Organisations with accredited activities that have agreed to be listed.', ar: 'مؤسسات لديها أنشطة معتمدة ووافقت على إدراجها.' };
export const generateMetadata = async ({ params }: PageParams) => pageMeta((await params).lang, '/providers', title, lead);

export default async function Page({ params }: PageParams) {
  const { lang, L } = await read(params);
  let list: Awaited<ReturnType<typeof listProviders>> | null = null;
  try { list = await listProviders(); } catch (e) { console.error('Directory failed:', e instanceof Error ? e.message : 'unknown error'); }
  return (
    <>
      <PageHead lang={lang} title={title} lead={lead} />
      <section className="band"><div className="wrap">
        {!list && <div className="notice bad"><p>{L({ en: 'The directory is not available right now. Please try again in a few minutes.', ar: 'الدليل غير متاح الآن. يرجى المحاولة بعد دقائق.' })}</p></div>}
        {list?.length === 0 && <div className="split lean">
          <h2>{L({ en: 'No providers are listed yet', ar: 'لا يوجد مزوّدون مدرجون بعد' })}</h2>
          <div><p>{L({ en: 'Names appear here once an accreditation has been decided and the provider agrees to be listed. Applications in progress are never shown.', ar: 'تظهر الأسماء هنا بعد صدور قرار الاعتماد وموافقة المزوّد على إدراجه. ولا تُعرض الطلبات قيد المعالجة أبداً.' })}</p>
            <p><Link href={`/${lang}/verify`}>{L({ en: 'Check a reference instead', ar: 'تحقّق من رقم مرجعي' })}</Link></p></div></div>}
        {list?.map((p) => <section className="group" key={p.id}>
          <div><h2>{p.number && p.stage === 'accredited' && p.accreditedUntil ? <Link href={`/${lang}${providerPath(p.number)}`}><bdi>{(lang === 'ar' && p.nameAr) || p.name}</bdi></Link> : <bdi>{(lang === 'ar' && p.nameAr) || p.name}</bdi>}</h2><p className="muted">{p.country}</p></div>
          <ul>{p.records.map((r) => <li key={r.id}><h3><Link href={`/${lang}/verify/${encodeURIComponent(r.reference)}`}><bdi>{r.title}</bdi></Link></h3><p className="muted"><bdi>{r.reference}</bdi> · {L(statusText[r.status])}</p></li>)}</ul>
        </section>)}
      </div></section>
    </>
  );
}
