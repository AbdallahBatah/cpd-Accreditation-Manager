import { asc, desc, eq, ilike, isNull, or } from 'drizzle-orm';
import Link from 'next/link';
import { Filters, isDay, likeText, pick } from '@/components/Filters';
import { Amount, Figures, PaymentTable } from '@/components/Money';
import { day } from '@/components/RecordResult';
import { db } from '@/db';
import { charges, instalments, invoices, paymentMethod, payments, providers } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { type Balance, balances, methodText, pence } from '@/lib/money';
import { collected } from '@/lib/collected';
import { ExportLinks } from '@/components/ExportLinks';
import { one, read, type PageParams } from '@/lib/page';
import { today } from '@/lib/providers';
import { SortTh } from '@/components/SortHead';
import { staffTitle } from '@/lib/staff-pages';

const SHOWN = 200;
export const generateMetadata = staffTitle('/finance');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const s = await searchParams;
  await requireStaff(lang, ['finance']);
  const { f, method, people, dueBy, gotBy, numbers, name, sums, rows, shown, sort } = await collected(s, lang);
  const inList = new Map<string, number>(); for (const p of shown) inList.set(p.currency, (inList.get(p.currency) ?? 0) + pence(p.amount));
  const none = people.filter((p) => !dueBy.has(p.id) && !gotBy.has(p.id)); const path = `/${lang}/staff/finance`; const by = { path, query: f, sort };
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Money received', 'التحصيل')}</h1>
      <Figures lang={lang} list={[...sums.values()].sort((a, b) => b.total - a.total)} first={[say('Received this month', 'وصل هذا الشهر'), (b) => (b as Balance & { month?: number }).month ?? 0]} />
      <Filters lang={lang} path={path} keep={sort ? { sort } : undefined} items={[
        { name: 'q', label: say('Company', 'الشركة'), value: f.q },
        { name: 'owes', label: say('Balance', 'الرصيد'), value: f.owes, options: [['yes', say('Has something to pay', 'عليها مبلغ')], ['late', say('Overdue', 'متأخرة')], ['no', say('Nothing left to pay', 'لا شيء عليها')]] },
        { name: 'method', label: say('Payment method', 'طريقة الدفع'), value: method ?? '', options: Object.entries(methodText).map(([k, v]) => [k, v[lang]]) },
        { name: 'from', label: say('Payments from', 'الدفعات من'), value: f.from, type: 'date' }, { name: 'to', label: say('Payments to', 'الدفعات إلى'), value: f.to, type: 'date' }]} />
      <div className="block"><h2>{say(`Companies: ${rows.length}`, `الشركات: ${rows.length}`)}</h2><ExportLinks lang={lang} list="balances" query={{ ...f, sort }} />
        {!rows.length ? <p>{say('Nothing here yet.', 'لا يوجد شيء هنا بعد.')}</p> : <div className="scroll" tabIndex={0} role="region" aria-label={say('Companies', 'الشركات')}><table>
          <thead><tr><SortTh by={by} col="name">{say('Company', 'الشركة')}</SortTh><SortTh by={by} col="fee">{say('Accreditation amount', 'مبلغ الاعتماد')}</SortTh><SortTh by={by} col="total">{say('Total to collect', 'إجمالي المطلوب')}</SortTh><SortTh by={by} col="paid">{say('Paid', 'المدفوع')}</SortTh><SortTh by={by} col="owed">{say('Left to pay', 'المتبقي')}</SortTh><SortTh by={by} col="last">{say('Last payment', 'آخر دفعة')}</SortTh></tr></thead>
          <tbody>{rows.map((e) => <tr key={e.id}><td><b><Link href={`${path}/${e.id}`}><bdi>{name.get(e.id)}</bdi></Link></b></td>{(['fee', 'total', 'paid', 'owed'] as const).map((k) => <td key={k}>{e.list.map((b) => <div key={b.currency}><Amount p={b[k]} currency={b.currency} lang={lang} />{k === 'owed' && b.late > 0 && <span className="late">{say('Overdue', 'متأخر')}</span>}</div>)}</td>)}<td>{e.last ? day(e.last, lang) : say('None', 'لا يوجد')}</td></tr>)}</tbody></table></div>}
        {none.length > 0 && !f.owes && <details className="add"><summary>{say(`Companies with no amounts yet: ${none.length}`, `شركات من دون مبالغ بعد: ${none.length}`)}</summary><ul className="names">{none.map((p) => <li key={p.id}><Link href={`${path}/${p.id}`}><bdi>{name.get(p.id)}</bdi></Link></li>)}</ul></details>}</div>
      <div className="block" id="payments"><h2>{say('Payments received', 'الدفعات المستلمة')}</h2><ExportLinks lang={lang} list="payments" query={f} />
        {inList.size > 0 && <p>{say(`${shown.length} payments, `, `عدد الدفعات ${shown.length}، ومجموعها `)}{[...inList].map(([c, p], i) => <span key={c}>{i > 0 && say(', ', '، ')}<b><Amount p={p} currency={c} lang={lang} /></b></span>)}</p>}
        {shown.length ? <PaymentTable lang={lang} rows={shown.slice(0, SHOWN)} names={name} bills={new Map(numbers.map((i) => [i.id, i.number]))} /> : <p>{say('None yet.', 'لا توجد دفعات بعد.')}</p>}
        {shown.length > SHOWN && <p className="muted">{say(`The latest ${SHOWN} are shown. Choose dates to see others.`, `تظهر آخر ${SHOWN} دفعة. اختر تاريخاً لترى غيرها.`)}</p>}</div>
    </div></section>
  );
}
