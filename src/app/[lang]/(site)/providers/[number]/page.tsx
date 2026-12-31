import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Agenda } from '@/components/OfferParts';
import { day } from '@/components/RecordResult';
import { countryName, isCountry } from '@/content/countries';
import { serviceBySlug } from '@/content/services';
import { words } from '@/lib/form';
import { money, pence } from '@/lib/money';
import { read, type PageParams } from '@/lib/page';
import { providerPath, publicProvider } from '@/lib/public-pages';

export const dynamic = 'force-dynamic';
type P = PageParams<{ number: string }>;
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await read(params); const x = await publicProvider(decodeURIComponent((await params).number)); if (!x) return {}; const path = providerPath(x.row.number!);
  return { title: (lang === 'ar' && x.row.nameAr) || x.row.name, description: ((lang === 'ar' && x.row.aboutAr) || x.row.about)?.slice(0, 160), alternates: { canonical: `/${lang}${path}`, languages: { en: `/en${path}`, ar: `/ar${path}` } }, robots: x.live ? undefined : { index: false } };
}
export default async function Page({ params }: P) {
  const { lang } = await read(params); const say = words(lang); const x = await publicProvider(decodeURIComponent((await params).number)); if (!x) notFound();
  const { row: p, live, logo, courses, dates } = x; const name = (lang === 'ar' && p.nameAr) || p.name; const about = (lang === 'ar' && p.aboutAr) || p.about;
  return <section className="band sheet"><div className="wrap">
    <p><Link href={`/${lang}/providers`}>{say('Provider directory', 'دليل المزوّدين')}</Link></p>
    <header className="company"><div className="company-logo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {logo ? <img src={`/api/public-logo/${p.id}`} alt={say(`Logo of ${name}`, `شعار ${name}`)} /> : <span aria-hidden="true">{[...name][0]}</span>}</div>
      <div><h1 className="acct-title"><bdi>{name}</bdi></h1><p className="muted">{[p.kind === 'individual' ? say('Trainer', 'مدرّب') : say('Training provider', 'مزوّد تدريب'), isCountry(p.country) ? countryName(p.country, lang) : p.country].filter(Boolean).join(say(', ', '، '))}</p>
        <p><span className={`status ${live ? 'active' : ''}`}>{live ? say('Accreditation current', 'الاعتماد سارٍ') : say('Accreditation ended', 'انتهى الاعتماد')}</span></p>
        {live && p.website && <p><a href={p.website} target="_blank" rel="noreferrer nofollow"><bdi>{new URL(p.website).host}</bdi></a></p>}</div>
      <div className="company-end"><span>{say('Accreditation number', 'رقم الاعتماد')}</span><b><Link href={`/${lang}/verify/${encodeURIComponent(p.number!)}`}><bdi>{p.number}</bdi></Link></b><span>{live ? say('Valid until ', 'سارٍ حتى ') : say('Ended on ', 'انتهى في ')}{day(p.accreditedUntil!, lang)}</span></div></header>
    {live && about && <p className="lead" dir="auto" style={{ whiteSpace: 'pre-wrap', maxWidth: '46rem' }}>{about}</p>}
    {live && <div className="block"><h2>{say('Accredited courses', 'الدورات المعتمدة')}</h2>{courses.length ? <ul className="offers">{courses.map((c) => <li key={c.id}><p className="muted">{serviceBySlug(c.category)?.name[lang] ?? c.category}</p><h3><bdi>{c.title}</bdi></h3>{c.about && <p dir="auto" style={{ whiteSpace: 'pre-wrap' }}>{c.about}</p>}
      <p className="muted">{[c.cpdHours && say(`Up to ${Number(c.cpdHours)} CPD hours`, `حتى ${Number(c.cpdHours)} ساعة CPD`), c.deliveryMode].filter(Boolean).join(say(', ', '، '))}</p>
      <div className="offer-end">{c.price && <b><bdi>{money(pence(c.price), c.currency ?? 'GBP', lang)}</bdi></b>}{c.bookingUrl && <a className="btn line" href={c.bookingUrl} target="_blank" rel="noreferrer nofollow">{say('Book', 'احجز')}</a>}<Link href={`/${lang}/verify/${encodeURIComponent(c.reference)}`}>{say('Check accreditation', 'تحقّق من الاعتماد')}</Link></div></li>)}</ul> : <p>{say('No current courses.', 'لا توجد دورات سارية.')}</p>}</div>}
    {dates.length > 0 && <div className="block"><h2>{say('Coming dates', 'المواعيد القادمة')}</h2><Agenda lang={lang} rows={dates} names={false} /></div>}
    <p className="muted" style={{ marginTop: '2.4rem', maxWidth: '46rem' }}>{say('Accreditation covers only the courses listed here. The provider sets the prices, dates and descriptions, and is responsible for them.', 'يشمل الاعتماد الدورات المذكورة هنا فقط. يحدد المزوّد الأسعار والمواعيد والأوصاف، وهو المسؤول عنها.')}</p>
  </div></section>;
}
