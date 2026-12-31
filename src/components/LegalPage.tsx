import Link from 'next/link';
import { PageHead } from '@/components/ui';
import type { legal } from '@/content/legal';
import type { Lang } from '@/lib/i18n';

export function LegalPage({ lang, doc }: { lang: Lang; doc: (typeof legal)['terms'] }) {
  return (
    <>
      <PageHead lang={lang} title={doc.title} lead={doc.lead} />
      <div className="band"><div className="wrap prose">
        {doc.sections.map((s) => <section key={s.h.en}><h2>{s.h[lang]}</h2>{s.p.map((p) => <p key={p.en}>{p[lang]}</p>)}</section>)}
        <p style={{ marginTop: '2.5rem' }}><Link href={`/${lang}/contact`}>{lang === 'ar' ? 'نموذج التواصل' : 'Contact form'}</Link></p>
      </div></div>
    </>
  );
}
