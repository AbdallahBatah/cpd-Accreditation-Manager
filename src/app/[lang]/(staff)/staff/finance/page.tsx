import { asc, desc, eq, ilike, isNull, or } from 'drizzle-orm';
import Link from 'next/link';
import { Filters, isDay, likeText, pick } from '@/components/Filters';
import { Amount, Figures, PaymentTable } from '@/components/Money';
import { day } from '@/components/RecordResult';
import { db } from '@/db';
import { charges, invoices, paymentMethod, payments, providers } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { type Balance, balances, methodText, pence } from '@/lib/money';
import { one, read, type PageParams } from '@/lib/page';
import { today } from '@/lib/providers';
import { staffTitle } from '@/lib/staff-pages';

const SHOWN = 200;
export const generateMetadata = staffTitle('/finance');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const s = await searchParams;
  await requireStaff(lang, ['finance']);
  const f = { q: one(s.q).trim().slice(0, 80), owes: one(s.owes), from: isDay(one(s.from)), to: isDay(one(s.to)), method: one(s.method) }; const method = pick(f.method, paymentMethod.enumValues); const month = `${today().slice(0, 7)}-01`;
  const [people, due, got, numbers] = await Promise.all([
    db().select({ id: providers.id, name: providers.name, nameAr: providers.nameAr }).from(providers).where(f.q ? or(...[providers.name, providers.nameAr, providers.number, providers.email].map((c) => ilike(c, likeText(f.q)))) : undefined).orderBy(asc(providers.name)),
    db().select({ providerId: charges.providerId, kind: charges.kind, amount: charges.amount, currency: charges.currency, dueOn: charges.dueOn }).from(charges).where(isNull(charges.removedAt)),
    db().select().from(payments).where(isNull(payments.voidedAt)).orderBy(desc(payments.paidOn), desc(payments.createdAt)),
    db().select({ id: invoices.id, number: invoices.number }).from(invoices).where(eq(invoices.kind, 'final')),
  ]);
  const name = new Map(people.map((p) => [p.id, (lang === 'ar' && p.nameAr) || p.name]));
  const group = <X extends { providerId: string }>(l: X[]) => { const m = new Map<string, X[]>(); for (const x of l) m.set(x.providerId, [...(m.get(x.providerId) ?? []), x]); return m; };
  const dueBy = group(due), gotBy = group(got);
  const each = [...new Set([...dueBy.keys(), ...gotBy.keys()])].map((id) => ({ id, list: balances(dueBy.get(id) ?? [], gotBy.get(id) ?? []), last: gotBy.get(id)?.[0]?.paidOn }));
  // One company's credit never hides what another owes.
  const sums = new Map<string, Balance & { month: number }>();
  for (const { list } of each) for (const b of list) { const t = sums.get(b.currency) ?? { currency: b.currency, fee: 0, total: 0, paid: 0, late: 0, owed: 0, month: 0 }; sums.set(b.currency, { ...t, fee: t.fee + b.fee, total: t.total + b.total, paid: t.paid + b.paid, late: t.late + b.late, owed: t.owed + Math.max(0, b.owed) }); }
  for (const p of got) if (p.paidOn >= month) sums.get(p.currency)!.month += pence(p.amount);
  const rows = each.filter((e) => name.has(e.id) && (f.owes === 'yes' ? e.list.some((b) => b.owed > 0) : f.owes === 'late' ? e.list.some((b) => b.late > 0) : f.owes === 'no' ? e.list.every((b) => b.owed <= 0) : true)).sort((a, b) => (b.list[0]?.owed ?? 0) - (a.list[0]?.owed ?? 0));
  const shown = got.filter((p) => name.has(p.providerId) && (!f.from || p.paidOn >= f.from) && (!f.to || p.paidOn <= f.to) && (!method || p.method === method));
  const inList = new Map<string, number>(); for (const p of shown) inList.set(p.currency, (inList.get(p.currency) ?? 0) + pence(p.amount));
  const none = people.filter((p) => !dueBy.has(p.id) && !gotBy.has(p.id)); const path = `/${lang}/staff/finance`;
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Money received', 'التحصيل')}</h1>
      <Figures lang={lang} list={[...sums.values()].sort((a, b) => b.total - a.total)} first={[say('Received this month', 'وصل هذا الشهر'), (b) => (b as Balance & { month?: number }).month ?? 0]} />
      <Filters lang={lang} path={path} items={[
        { name: 'q', label: say('Company', 'الشركة'), value: f.q },
        { name: 'owes', label: say('Balance', 'الرصيد'), value: f.owes, options: [['yes', say('Has something to pay', 'عليها مبلغ')], ['late', say('Overdue', 'متأخرة')], ['no', say('Nothing left to pay', 'لا شيء عليها')]] },
        { name: 'method', label: say('Payment method', 'طريقة الدفع'), value: method ?? '', options: Object.entries(methodText).map(([k, v]) => [k, v[lang]]) },
        { name: 'from', label: say('Payments from', 'الدفعات من'), value: f.from, type: 'date' }, { name: 'to', label: say('Payments to', 'الدفعات إلى'), value: f.to, type: 'date' }]} />
      <div className="block"><h2>{say(`Companies: ${rows.length}`, `الشركات: ${rows.length}`)}</h2>
        {!rows.length ? <p>{say('Nothing here yet.', 'لا يوجد شيء هنا بعد.')}</p> : <div className="scroll" tabIndex={0} role="region" aria-label={say('Companies', 'الشركات')}><table>
          <thead><tr><th>{say('Company', 'الشركة')}</th><th>{say('Accreditation amount', 'مبلغ الاعتماد')}</th><th>{say('Total to collect', 'إجمالي المطلوب')}</th><th>{say('Paid', 'المدفوع')}</th><th>{say('Left to pay', 'المتبقي')}</th><th>{say('Last payment', 'آخر دفعة')}</th></tr></thead>
          <tbody>{rows.map((e) => <tr key={e.id}><td><b><Link href={`${path}/${e.id}`}><bdi>{name.get(e.id)}</bdi></Link></b></td>{(['fee', 'total', 'paid', 'owed'] as const).map((k) => <td key={k}>{e.list.map((b) => <div key={b.currency}><Amount p={b[k]} currency={b.currency} lang={lang} />{k === 'owed' && b.late > 0 && <span className="late">{say('Overdue', 'متأخر')}</span>}</div>)}</td>)}<td>{e.last ? day(e.last, lang) : say('None', 'لا يوجد')}</td></tr>)}</tbody></table></div>}
        {none.length > 0 && !f.owes && <details className="add"><summary>{say(`Companies with no amounts yet: ${none.length}`, `شركات من دون مبالغ بعد: ${none.length}`)}</summary><ul className="names">{none.map((p) => <li key={p.id}><Link href={`${path}/${p.id}`}><bdi>{name.get(p.id)}</bdi></Link></li>)}</ul></details>}</div>
      <div className="block" id="payments"><h2>{say('Payments received', 'الدفعات المستلمة')}</h2>
        {inList.size > 0 && <p>{say(`${shown.length} payments, `, `عدد الدفعات ${shown.length}، ومجموعها `)}{[...inList].map(([c, p], i) => <span key={c}>{i > 0 && say(', ', '، ')}<b><Amount p={p} currency={c} lang={lang} /></b></span>)}</p>}
        {shown.length ? <PaymentTable lang={lang} rows={shown.slice(0, SHOWN)} names={name} bills={new Map(numbers.map((i) => [i.id, i.number]))} /> : <p>{say('None yet.', 'لا توجد دفعات بعد.')}</p>}
        {shown.length > SHOWN && <p className="muted">{say(`The latest ${SHOWN} are shown. Choose dates to see others.`, `تظهر آخر ${SHOWN} دفعة. اختر تاريخاً لترى غيرها.`)}</p>}</div>
    </div></section>
  );
}
