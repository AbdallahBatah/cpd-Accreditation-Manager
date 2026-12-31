import Link from 'next/link';
import type { ReactNode } from 'react';
import type { accreditationRecords } from '@/db/schema';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import type { Money } from '@/lib/money';
import { currentStatus } from '@/lib/records';
import { statementOf } from '@/lib/statement';
import { Amount } from './Money';
import { day, statusText } from './RecordResult';

/** The figures that matter first. Each one leads to its list. */
export const Numbers = ({ items }: { items: { text: string; n: ReactNode; note?: ReactNode; href?: string; bad?: boolean }[] }) => <ul className="numbers">{items.map((x) => { const inside = <><b>{x.n}</b><span>{x.text}</span>{x.note && <small>{x.note}</small>}</>; return <li key={x.text} className={x.bad ? 'bad' : undefined}>{x.href ? <Link href={x.href}>{inside}</Link> : <div>{inside}</div>}</li>; })}</ul>;

type Course = typeof accreditationRecords.$inferSelect;
export function CourseTable({ lang, rows, counts, href, issue }: { lang: Lang; rows: Course[]; counts: Map<string, number>; /** Page of one course. */ href?: (c: Course) => string; /** Page to issue its certificates, when that is allowed. */ issue?: (c: Course) => string | null }) {
  const say = words(lang); const now = Date.now();
  return <div className="scroll" tabIndex={0} role="region" aria-label={say('Courses', 'الدورات')}><table className="cards"><thead><tr><th>{say('Course', 'الدورة')}</th><th>{say('Starts', 'البداية')}</th><th>{say('Expires', 'الانتهاء')}</th><th>{say('Status', 'الحالة')}</th><th>{say('CPD hours', 'ساعات CPD')}</th><th>{say('Certificates', 'الشهادات')}</th></tr></thead>
    <tbody>{rows.map((c) => { const s = currentStatus(c.status, c.expiresOn); const left = Math.ceil((Date.parse(c.expiresOn) - now) / 86_400_000); const go = issue?.(c); return <tr key={c.id}><td><b>{href ? <Link href={href(c)}><bdi>{c.title}</bdi></Link> : <bdi>{c.title}</bdi>}</b><br /><bdi className="muted">{c.reference}</bdi></td><td data-l={say('Starts', 'البداية')}>{day(c.issuedOn, lang)}</td><td data-l={say('Expires', 'الانتهاء')}>{day(c.expiresOn, lang)}{s === 'active' && left <= 90 && <><br /><span className="late-date">{say(`${Math.max(0, left)} days left`, `الأيام المتبقية: ${Math.max(0, left)}`)}</span></>}</td><td data-l={say('Status', 'الحالة')}><span className={`status ${s}`}>{statusText[s][lang]}</span></td><td data-l={say('CPD hours', 'ساعات CPD')}>{c.cpdHours ? Number(c.cpdHours) : ''}</td><td data-l={say('Certificates', 'الشهادات')}>{counts.get(c.id) ?? 0}{go && <><br /><Link href={go}>{say('Issue', 'إصدار')}</Link></>}</td></tr>; })}</tbody></table></div>;
}

/** The account in accounting form: debit, credit and the balance after each line. */
export function StatementView({ lang, data, provider }: { lang: Lang; data: Money; provider: string }) {
  const say = words(lang); const list = statementOf(data, lang); const A = ({ p, c }: { p: number; c: string }) => (p ? <Amount p={p} currency={c} lang={lang} /> : null);
  return <div className="block" id="statement"><h2>{say('Statement of account', 'كشف الحساب')}</h2>
    {!list.length ? <p>{say('Nothing yet. Amounts and payments appear here by themselves.', 'لا يوجد شيء بعد. تظهر المبالغ والدفعات هنا تلقائياً.')}</p> : <>
      <form className="period" method="get" action="/api/export/statement"><input type="hidden" name="lang" value={lang} /><input type="hidden" name="provider" value={provider} /><div className="field"><label htmlFor="st-from">{say('From', 'من')}</label><input id="st-from" type="date" name="from" /></div><div className="field"><label htmlFor="st-to">{say('To', 'إلى')}</label><input id="st-to" type="date" name="to" /></div><button className="btn line" name="format" value="pdf">{say('Download PDF', 'تنزيل PDF')}</button><button className="btn line" name="format" value="xlsx">{say('Download Excel', 'تنزيل Excel')}</button></form>
      {list.map((s) => { const shown = s.lines.slice(-100); const before = s.lines.length > 100 ? shown[0].balance - shown[0].debit + shown[0].credit : 0; return <div className="scroll" key={s.currency} tabIndex={0} role="region" aria-label={say(`Statement in ${s.currency}`, `كشف حساب بعملة ${s.currency}`)}><table className="ledger cards"><thead><tr><th>{say('Date', 'التاريخ')}</th><th>{say('Entry', 'البيان')}</th><th>{say('Debit (owed)', 'مدين (عليه)')}</th><th>{say('Credit (paid)', 'دائن (له)')}</th><th>{say('Balance', 'الرصيد')}</th></tr></thead>
        <tbody>{s.lines.length > 100 && <tr><td /><td>{say('Earlier entries. Download the statement to see them.', 'حركات أقدم. نزّل الكشف لعرضها.')}</td><td /><td /><td><A p={before} c={s.currency} /></td></tr>}
          {shown.map((x) => <tr key={x.key}><td data-l={say('Date', 'التاريخ')}>{day(x.date, lang)}</td><td>{x.invoiceId ? <><b>{x.text} <a href={`/api/invoices/${x.invoiceId}`} target="_blank"><bdi>{x.number}</bdi></a></b></> : <bdi>{x.text}</bdi>}</td><td data-l={x.debit ? say('Debit', 'مدين') : undefined}><A p={x.debit} c={s.currency} /></td><td className="in" data-l={x.credit ? say('Credit', 'دائن') : undefined}><A p={x.credit} c={s.currency} /></td><td data-l={say('Balance', 'الرصيد')}><Amount p={x.balance} currency={s.currency} lang={lang} /></td></tr>)}</tbody>
        <tfoot><tr><td /><th scope="row">{s.closing > 0 ? say('Left to pay', 'المتبقي على الشركة') : s.closing < 0 ? say('In credit', 'رصيد زائد للشركة') : say('Settled', 'الحساب مسدد')}</th><td data-l={say('Debit', 'مدين')}><A p={s.debit} c={s.currency} /></td><td data-l={say('Credit', 'دائن')}><A p={s.credit} c={s.currency} /></td><td data-l={say('Balance', 'الرصيد')}><b><Amount p={Math.abs(s.closing)} currency={s.currency} lang={lang} /></b></td></tr></tfoot></table></div>; })}</>}</div>;
}
