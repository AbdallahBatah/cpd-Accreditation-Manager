import Link from 'next/link';
import { PageHead } from '@/components/ui';
import type { Guide } from '@/content/guides';
import type { Lang } from '@/lib/i18n';

export function GuidePage({ lang, guide }: { lang: Lang; guide: Guide }) {
  return (
    <>
      <PageHead lang={lang} title={guide.title} lead={guide.lead} />
      <div className="band"><div className="wrap">
        {guide.sections.map((s) => (
          <section className="group" key={s.h.en}>
            <h2>{s.h[lang]}</h2>
            <div className="stack">
              {s.p?.map((p) => <p key={p.en}>{p[lang]}</p>)}
              {s.list && <ul className="stars">{s.list.map((i) => <li key={i.en}>{i[lang]}</li>)}</ul>}
              {s.link && <p><Link href={`/${lang}${s.link.href}`}>{s.link.label[lang]}</Link></p>}
            </div>
          </section>
        ))}
      </div></div>
      <section className="band on-navy scallop"><div className="wrap">
        <h2>{guide.end.h[lang]}</h2>
        <p style={{ marginTop: '1rem' }}>{guide.end.p[lang]}</p>
        <div className="actions">{guide.end.links.map((l, i) => <Link key={l.href} className={i ? 'btn line' : 'btn'} href={`/${lang}${l.href}`}>{l.label[lang]}</Link>)}</div>
      </div></section>
    </>
  );
}
