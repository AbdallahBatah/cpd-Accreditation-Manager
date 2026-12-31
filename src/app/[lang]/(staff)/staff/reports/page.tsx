import Link from 'next/link';
import { ExportLinks } from '@/components/ExportLinks';
import { Filters } from '@/components/Filters';
import { Amount } from '@/components/Money';
import { day } from '@/components/RecordResult';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { methodText } from '@/lib/money';
import { one, read, type PageParams } from '@/lib/page';
import { today } from '@/lib/providers';
import { ageOf, ages, moneyReport } from '@/lib/report';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/reports');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); await requireStaff(lang, ['finance']);
  const asked = one((await searchParams).year); const year = /^20\d\d$/.test(asked) ? asked : today().slice(0, 4); const r = await moneyReport(year); const path = `/${lang}/staff`;
  const month = (m: string) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn-ca-gregory' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-01T00:00:00Z`));
  const ageText: Record<string, string> = { soon: say('Not due yet', 'لم يحن موعدها'), d30: say('1 to 30 days late', 'متأخرة 1 إلى 30 يوماً'), d60: say('31 to 60 days late', 'متأخرة 31 إلى 60 يوماً'), d90: say('61 to 90 days late', 'متأخرة 61 إلى 90 يوماً'), more: say('More than 90 days late', 'متأخرة أكثر من 90 يوماً') };
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say(`Money report ${year}`, `التقرير المالي ${year}`)}</h1>
      <Filters lang={lang} path={`${path}/reports`} items={[{ name: 'year', label: say('Year', 'السنة'), value: year, options: [...new Set([year, ...r.years])].map((y): [string, string] => [y, y]) }]} />
      <ExportLinks lang={lang} list="report" query={{ year }} />
      {[...new Set([...r.sums, ...r.owed].map(([c]) => c))].map((c) => { const s = r.sums.find(([x]) => x === c)?.[1], o = r.owed.find(([x]) => x === c)?.[1]; return <dl className="figures" key={c}><div><dt>{say('Invoiced this year', 'فواتير السنة')}</dt><dd><Amount p={s?.invoiced ?? 0} currency={c} lang={lang} /></dd></div><div><dt>{say('Received this year', 'المحصّل في السنة')}</dt><dd><Amount p={s?.received ?? 0} currency={c} lang={lang} /></dd></div><div><dt>{say('Owed today', 'الديون اليوم')}</dt><dd><Amount p={o?.left ?? 0} currency={c} lang={lang} /></dd></div><div className="owed"><dt>{say('Overdue today', 'المتأخر اليوم')}</dt><dd><Amount p={o?.late ?? 0} currency={c} lang={lang} /></dd></div></dl>; })}
      <div className="block"><h2>{say('By month', 'حسب الشهر')}</h2>{r.rows.length ? <div className="scroll" tabIndex={0} role="region" aria-label={say('By month', 'حسب الشهر')}><table><thead><tr><th>{say('Month', 'الشهر')}</th><th>{say('Invoiced', 'المفوتر')}</th><th>{say('Received', 'المحصّل')}</th></tr></thead><tbody>{r.rows.map((x) => <tr key={x.month + x.currency}><td>{month(x.month)}</td><td><Amount p={x.invoiced} currency={x.currency} lang={lang} /></td><td><Amount p={x.received} currency={x.currency} lang={lang} /></td></tr>)}</tbody></table></div> : <p>{say('Nothing in this year yet.', 'لا يوجد شيء في هذه السنة بعد.')}</p>}</div>
      {r.methods.length > 0 && <div className="block"><h2>{say('By payment method', 'حسب طريقة الدفع')}</h2><ul className="plain-list">{r.methods.map((m) => <li key={m.method + m.c}><b><Amount p={m.sum} currency={m.c} lang={lang} /></b> {methodText[m.method][lang]} <span className="muted">{say(`${m.n} payments`, `عدد الدفعات: ${m.n}`)}</span></li>)}</ul></div>}
      <div className="block"><h2>{say('Debts today, by age', 'الديون اليوم حسب مدة التأخير')}</h2>{r.debts.length ? <><ul className="plain-list">{ages.flatMap(([, k]) => { const by = new Map<string, number>(); for (const d of r.debts) if (ageOf(d.days) === k) by.set(d.currency, (by.get(d.currency) ?? 0) + d.left); return [...by].map(([c, p]) => <li key={k + c}><b><Amount p={p} currency={c} lang={lang} /></b> {ageText[k]}</li>); })}</ul>
        <div className="scroll" tabIndex={0} role="region" aria-label={say('Debts', 'الديون')} style={{ marginTop: '1.4rem' }}><table><thead><tr><th>{say('Company', 'الشركة')}</th><th>{say('Invoice', 'الفاتورة')}</th><th>{say('Due', 'الاستحقاق')}</th><th>{say('Left to pay', 'المتبقي')}</th></tr></thead><tbody>{r.debts.slice(0, 100).map((d) => <tr key={d.id}><td><b><Link href={`${path}/finance/${d.providerId}`}><bdi>{(lang === 'ar' && d.nameAr) || d.name}</bdi></Link></b></td><td><a href={`/api/invoices/${d.id}`} target="_blank"><bdi>{d.number}</bdi></a></td><td>{d.dueOn ? day(d.dueOn, lang) : ''}{d.days > 0 && <span className="late">{say(`${d.days} days late`, `متأخرة ${d.days} يوماً`)}</span>}</td><td><Amount p={d.left} currency={d.currency} lang={lang} /></td></tr>)}</tbody></table></div></> : <p>{say('Nobody owes anything.', 'لا توجد ديون.')}</p>}</div>
    </div></section>
  );
}
