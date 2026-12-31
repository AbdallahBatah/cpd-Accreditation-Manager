import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Lang, T } from '@/lib/i18n';

export function PageHead({ lang, title, lead, crumb }: { lang: Lang; title: T; lead: T; crumb?: { href: string; label: T } }) {
  return (
    <div className="pagehead">
      <div className="wrap">
        {crumb && <p className="crumb"><Link href={`/${lang}${crumb.href}`}>{crumb.label[lang]}</Link></p>}
        <h1>{title[lang]}</h1>
        <p className="lead">{lead[lang]}</p>
      </div>
    </div>
  );
}

export function Rows({ rows, tight }: { rows: [ReactNode, ReactNode][]; tight?: boolean }) {
  return <dl className={tight ? 'rows tight' : 'rows'}>{rows.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

export function QuoteBand({ lang, href = '/contact?type=quotation' }: { lang: Lang; href?: string }) {
  const ar = lang === 'ar';
  return (
    <section className="band on-navy scallop">
      <div className="wrap split">
        <div>
          <h2>{ar ? 'أخبرنا بما تريد اعتماده' : 'Tell us what you want accredited'}</h2>
          <p>{ar
            ? 'أرسل عدد الأنشطة وفئاتها، ونعود إليك بعرض سعر مكتوب يوضح ما يشمله. طلب العرض لا يلزمك بشيء.'
            : 'Send us the number of activities and their categories. We reply with a written quotation that sets out what it includes. Asking commits you to nothing.'}</p>
        </div>
        <div className="actions" style={{ alignSelf: 'center' }}>
          <Link className="btn" href={`/${lang}${href}`}>{ar ? 'اطلب عرض سعر' : 'Request a quotation'}</Link>
          <Link className="btn line" href={`/${lang}/readiness`}>{ar ? 'راجع الأدلة المطلوبة' : 'See what evidence you need'}</Link>
        </div>
      </div>
    </section>
  );
}

export function Lookup({ lang, value = '', id = 'ref' }: { lang: Lang; value?: string; id?: string }) {
  const ar = lang === 'ar';
  return (
    <form className="lookup" action={`/${lang}/verify`} method="get" role="search">
      <div className="field">
        <label htmlFor={id}>{ar ? 'الرقم المرجعي للاعتماد' : 'Accreditation reference'}</label>
        <input id={id} name="ref" required maxLength={60} defaultValue={value} autoComplete="off" spellCheck={false} dir="ltr" />
      </div>
      <button className="btn">{ar ? 'تحقّق' : 'Check'}</button>
    </form>
  );
}
