import Link from 'next/link';
import { ExportLinks } from '@/components/ExportLinks';
import { Filters } from '@/components/Filters';
import { requireFull } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { performance } from '@/lib/performance';
import { addDays, today } from '@/lib/providers';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/performance');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); await requireFull(lang); const { f, columns, rows } = await performance(await searchParams); const path = `/${lang}/staff/performance`; const now = today(), month = `${now.slice(0, 7)}-01`, before = addDays(month, -1);
  return <section className="band sheet"><div className="wrap"><h1 className="acct-title">{say('Staff performance', 'أداء الموظفين')}</h1>
    <nav className="tabs" aria-label={say('Period', 'الفترة')}><ul>{[[say('This month', 'هذا الشهر'), month, now], [say('Last month', 'الشهر الماضي'), `${before.slice(0, 7)}-01`, before], [say('Last 90 days', 'آخر 90 يوماً'), addDays(now, -89), now], [say('This year', 'هذه السنة'), `${now.slice(0, 4)}-01-01`, now]].map(([t, a, b]) => <li key={t}><Link href={`${path}?from=${a}&to=${b}`} aria-current={a === f.from && b === f.to ? 'page' : undefined}>{t}</Link></li>)}</ul></nav>
    <Filters lang={lang} path={path} items={[{ name: 'from', label: say('From', 'من تاريخ'), value: f.from, type: 'date' }, { name: 'to', label: say('To', 'إلى تاريخ'), value: f.to, type: 'date' }]} /><ExportLinks lang={lang} list="performance" query={f} />
    <div className="scroll" tabIndex={0} role="region" aria-label={say('Staff performance', 'أداء الموظفين')}><table className="numbers"><thead><tr><th>{say('Name', 'الاسم')}</th>{columns.map((c) => <th key={c.key}>{c.label[lang]}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r.id}><th scope="row"><bdi>{r.name}</bdi></th>{columns.map((c) => <td key={c.key} className={c.key === 'late' && r.v.late ? 'late-date' : undefined}>{r.v[c.key]}</td>)}</tr>)}</tbody></table></div>
    <p className="muted" style={{ marginTop: '1.2rem', maxWidth: '46rem' }}>{say('"Now" columns show today, and the others count the chosen dates. A deal counts for the person responsible for the lead. These numbers show activity, not its quality.', 'الأعمدة التي فيها «الآن» تعرض وضع اليوم، والبقية تحسب الفترة المختارة. تُحسب الصفقة لمسؤول العميل المحتمل. وهذه الأرقام تعرض حجم العمل لا جودته.')}</p></div></section>;
}
