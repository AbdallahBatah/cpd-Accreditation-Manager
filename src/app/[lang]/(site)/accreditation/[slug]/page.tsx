import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHead, QuoteBand } from '@/components/ui';
import { serviceBySlug, services } from '@/content/services';
import { pageMeta } from '@/lib/meta';
import { read, type PageParams } from '@/lib/page';

type P = PageParams<{ slug: string }>;
export const generateStaticParams = () => services.map((s) => ({ slug: s.slug }));
export async function generateMetadata({ params }: P) {
  const { lang, slug } = await params;
  const s = serviceBySlug(slug);
  return s ? pageMeta(lang, `/accreditation/${slug}`, s.name, s.summary) : {};
}

export default async function Page({ params }: P) {
  const { lang, L } = await read(params);
  const s = serviceBySlug((await params).slug);
  if (!s) notFound();
  const related = services.filter((o) => o !== s && o.group === s.group);
  return (
    <>
      <PageHead lang={lang} title={s.name} lead={s.summary} crumb={{ href: '/accreditation', label: { en: 'All categories', ar: 'جميع الفئات' } }} />
      <section className="band">
        <div className="wrap split">
          <div><h2>{L({ en: 'What the accreditation covers', ar: 'ما الذي يغطيه الاعتماد' })}</h2><p className="lead">{s.covers[lang]}</p></div>
          <div><h2>{L({ en: 'What it leaves out', ar: 'ما الذي لا يشمله' })}</h2><p className="lead">{s.excludes[lang]}</p></div>
        </div>
      </section>
      <section className="band wash">
        <div className="wrap split lean">
          <div><h2>{L({ en: 'What assessors look at', ar: 'ما الذي ينظر إليه المقيّمون' })}</h2><ul className="stars">{s.criteria.map((c) => <li key={c.en}>{c[lang]}</li>)}</ul></div>
          <div className="frame"><div className="in">
            <h3>{L({ en: 'Evidence to prepare', ar: 'الأدلة المطلوب تجهيزها' })}</h3>
            <ul className="plain">{s.evidence.map((e) => <li key={e.en}>{e[lang]}</li>)}</ul>
            <p style={{ marginTop: '1.3rem' }}>{L({ en: 'An assessor may ask for more where your activity calls for it.', ar: 'قد يطلب المقيّم أدلة إضافية إذا استدعى نشاطك ذلك.' })}</p>
            <p><Link href={`/${lang}/readiness?category=${s.slug}`}>{L({ en: 'Open this as a checklist', ar: 'افتحها كقائمة تحقق' })}</Link></p>
          </div></div>
        </div>
      </section>
      <section className="band"><div className="wrap">
        <h2>{L({ en: 'Before you apply', ar: 'قبل التقديم' })}</h2>
        <div className="actions">
          <Link className="btn line" href={`/${lang}/who-can-apply`}>{L({ en: 'Who can apply', ar: 'من يمكنه التقديم' })}</Link>
          <Link className="btn line" href={`/${lang}/how-it-works`}>{L({ en: 'Stages and decisions', ar: 'المراحل والقرارات' })}</Link>
          <Link className="btn line" href={`/${lang}/how-it-works#fees`}>{L({ en: 'Fees and payment', ar: 'الرسوم والدفع' })}</Link>
          {s.group !== 'platform' && <Link className="btn line" href={`/${lang}/resources#hours`}>{L({ en: 'Work out CPD hours', ar: 'احسب ساعات CPD' })}</Link>}
        </div>
      </div></section>
      {related.length > 0 && (
        <section className="band wash">
          <div className="wrap split lean">
            <h2>{L({ en: 'Is another category closer?', ar: 'هل توجد فئة أقرب إليك؟' })}</h2>
            <ul className="plain">{related.map((r) => <li key={r.slug}><Link href={`/${lang}/accreditation/${r.slug}`}>{r.name[lang]}</Link><br /><span className="muted">{r.summary[lang]}</span></li>)}</ul>
          </div>
        </section>
      )}
      <QuoteBand lang={lang} href={`/contact?type=quotation&service=${s.slug}`} />
    </>
  );
}
