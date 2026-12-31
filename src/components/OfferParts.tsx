import Link from 'next/link';
import { addDate, removeDate, saveSale } from '@/actions/public-page';
import type { accreditationRecords, sessionsOnOffer } from '@/db/schema';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { money, pence } from '@/lib/money';
import { providerPath, type Upcoming } from '@/lib/public-pages';
import { ActionForm, AreaField, Field, SelectField } from './ActionForm';
import { currencyChoices } from './RecordForms';
import { day } from './RecordResult';

const span = (a: string, b: string, lang: Lang) => (a === b ? day(a, lang) : `${day(a, lang)} – ${day(b, lang)}`);
type Course = typeof accreditationRecords.$inferSelect; type Session = typeof sessionsOnOffer.$inferSelect;
/** The dates of one course, for the provider and the staff. */
export function Dates({ lang, course, list }: { lang: Lang; course: Course; list: Session[] }) {
  const say = words(lang); const k = course.id.slice(0, 8); const optional = say('(optional)', '(اختياري)');
  return <div className="stack">{list.length > 0 && <ul className="plain-list">{list.map((s) => <li key={s.id}><b>{span(s.startsOn, s.endsOn, lang)}</b> <span className="muted">{[s.online ? say('Online', 'عن بُعد') : '', s.place, s.hours, s.language].filter(Boolean).join(say(', ', '، '))}</span> <ActionForm compact lang={lang} action={removeDate.bind(null, lang, s.id)} submit={say('Remove', 'حذف')} busy="…" className="link-btn" /></li>)}</ul>}
    <details className="add"><summary>{say('Add a date', 'إضافة موعد')}</summary><ActionForm lang={lang} action={addDate.bind(null, lang, course.id)} submit={say('Add to the calendar', 'إضافة إلى التقويم')} busy="…" className="btn line" resetOnOk>
      <div className="pair"><Field id={`s1-${k}`} name="startsOn" type="date" label={say('Starts on', 'يبدأ في')} /><Field id={`s2-${k}`} name="endsOn" type="date" label={say('Ends on', 'ينتهي في')} optional={optional} /></div>
      <div className="pair"><SelectField id={`s3-${k}`} name="how" label={say('Delivery', 'طريقة التقديم')} options={[['place', say('In person', 'حضورياً')], ['online', say('Online', 'عن بُعد')]]} defaultValue="place" /><Field id={`s4-${k}`} name="place" label={say('City and place', 'المدينة والمكان')} maxLength={120} dir="auto" autoComplete="off" /></div>
      <div className="pair"><Field id={`s5-${k}`} name="hours" label={say('Time', 'الوقت')} optional={optional} hint={say('Such as 09:00 to 15:00, Amman time', 'مثل 09:00 إلى 15:00 بتوقيت عمّان')} maxLength={60} dir="auto" autoComplete="off" /><Field id={`s6-${k}`} name="language" label={say('Language', 'اللغة')} optional={optional} maxLength={60} dir="auto" autoComplete="off" /></div></ActionForm></details></div>;
}
export function SaleForm({ lang, course: r }: { lang: Lang; course: Course }) {
  const say = words(lang); const optional = say('(optional)', '(اختياري)'); const k = r.id.slice(0, 8);
  return <ActionForm lang={lang} action={saveSale.bind(null, lang, r.id)} submit={say('Save', 'حفظ')} busy="…" className="btn line">
    <div className="pair"><Field id={`p1-${k}`} name="price" label={say('Price for learners', 'السعر للمتدربين')} optional={optional} defaultValue={r.price ?? ''} inputMode="decimal" maxLength={20} dir="ltr" autoComplete="off" /><SelectField id={`p2-${k}`} name="currency" label={say('Currency', 'العملة')} options={currencyChoices} defaultValue={r.currency ?? 'GBP'} /></div>
    <Field id={`p3-${k}`} name="bookingUrl" label={say('Booking page', 'صفحة الحجز')} optional={optional} defaultValue={r.bookingUrl ?? ''} maxLength={300} dir="ltr" autoComplete="off" />
    <AreaField id={`p4-${k}`} name="about" label={say('About this course', 'نبذة عن الدورة')} optional={optional} defaultValue={r.about ?? ''} maxLength={1200} rows={3} /></ActionForm>;
}

/** Course dates for visitors, grouped by month. */
export function Agenda({ lang, rows, names = true }: { lang: Lang; rows: Upcoming[]; names?: boolean }) {
  const say = words(lang); const months = [...new Set(rows.map((r) => r.s.startsOn.slice(0, 7)))]; const locale = lang === 'ar' ? 'ar-u-nu-latn-ca-gregory' : 'en-GB'; const part = (v: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...o, timeZone: 'UTC' }).format(new Date(`${v}T00:00:00Z`));
  return <>{months.map((m) => <section className="agenda" key={m}><h2>{part(`${m}-01`, { month: 'long', year: 'numeric' })}</h2><ul>{rows.filter((r) => r.s.startsOn.startsWith(m)).map((r) => <li key={r.s.id}>
    <time dateTime={r.s.startsOn}><b>{part(r.s.startsOn, { day: 'numeric' })}</b>{part(r.s.startsOn, { weekday: 'short' })}</time>
    <div><h3><Link href={`/${lang}/verify/${encodeURIComponent(r.reference)}`}><bdi>{r.title}</bdi></Link></h3>{names && <p><Link href={`/${lang}${providerPath(r.number!)}`}><bdi>{(lang === 'ar' && r.providerAr) || r.provider}</bdi></Link></p>}
      <p className="muted">{[r.s.endsOn !== r.s.startsOn && say(`Until ${day(r.s.endsOn, lang)}`, `حتى ${day(r.s.endsOn, lang)}`), r.s.online ? say('Online', 'عن بُعد') : '', r.s.place, r.s.hours, r.s.language, r.hours && say(`Up to ${Number(r.hours)} CPD hours`, `حتى ${Number(r.hours)} ساعة CPD`)].filter(Boolean).join(say(', ', '، '))}</p></div>
    <div className="agenda-end">{r.price && <b><bdi>{money(pence(r.price), r.currency ?? 'GBP', lang)}</bdi></b>}{r.bookingUrl && <a className="btn line" href={r.bookingUrl} target="_blank" rel="noreferrer nofollow">{say('Book', 'احجز')}</a>}</div></li>)}</ul></section>)}</>;
}
