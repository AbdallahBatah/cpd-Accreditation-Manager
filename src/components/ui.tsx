import Link from 'next/link';
import type { ReactNode } from 'react';
import { text, wording } from '@/lib/content';
import type { Lang, T } from '@/lib/i18n';

export function PageHead({ lang, title, lead, crumb }: { lang: Lang; title: T; lead: T; crumb?: { href: string; label: T } }) {
  return (
    <div className="pagehead">
      <div className="wrap">
        {crumb && <p className="crumb"><Link href={`/${lang}${crumb.href}`}>{text(crumb.label)[lang]}</Link></p>}
        <h1>{text(title)[lang]}</h1>
        <p className="lead">{text(lead)[lang]}</p>
      </div>
    </div>
  );
}

export function Rows({ rows, tight }: { rows: [ReactNode, ReactNode][]; tight?: boolean }) {
  return <dl className={tight ? 'rows tight' : 'rows'}>{rows.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

export function QuoteBand({ lang, href = '/contact?type=quotation' }: { lang: Lang; href?: string }) {
  const L = wording(lang);
  return (
    <section className="band on-navy scallop">
      <div className="wrap split">
        <div>
          <h2>{L({ en: 'Tell us what you want accredited', ar: 'أخبرنا بما تريد اعتماده' })}</h2>
          <p>{L({
            en: 'Send us the number of activities and their categories. We reply with a written quotation that sets out what it includes. Asking commits you to nothing.',
            ar: 'أرسل عدد الأنشطة وفئاتها، ونعود إليك بعرض سعر مكتوب يوضح ما يشمله. طلب العرض لا يلزمك بشيء.',
          })}</p>
        </div>
        <div className="actions" style={{ alignSelf: 'center' }}>
          <Link className="btn" href={`/${lang}${href}`}>{L({ en: 'Request a quotation', ar: 'اطلب عرض سعر' })}</Link>
          <Link className="btn line" href={`/${lang}/readiness`}>{L({ en: 'See what evidence you need', ar: 'راجع الأدلة المطلوبة' })}</Link>
        </div>
      </div>
    </section>
  );
}
