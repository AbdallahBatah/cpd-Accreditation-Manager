import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { addCharge, addPayment, cancelInvoice, finalise, makeInvoice, removeCharge, voidPayment } from '@/actions/money';
import type { providers } from '@/db/schema';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { mailReady } from '@/lib/mail';
import { type Balance, type Charge, chargeText, currencies, invoiceSettings, type InvoiceState, methodText, money, type Money, type Payment, pence, stateText } from '@/lib/money';
import { today } from '@/lib/providers';
import { ActionForm, AreaField, Field, SelectField, Tick } from './ActionForm';
import { day } from './RecordResult';

type Bill = Money['invoices'][number];
export const Amount = ({ p, currency, lang }: { p: number; currency: string; lang: Lang }) => <bdi className="amount">{money(p, currency, lang)}</bdi>;
export const InvoiceTag = ({ state, lang }: { state: InvoiceState; lang: Lang }) => <span className={`status ${state === 'paid' ? 'active' : ['overdue', 'cancelled', 'unpaid'].includes(state) ? '' : 'plainly'}`}>{stateText[state][lang]}</span>;

/** The figures at the top: one row for each currency in use. */
export function Figures({ lang, list, first }: { lang: Lang; list: Balance[]; first?: [string, (b: Balance) => number] }) {
  const say = words(lang); const shown = list.length ? list : [{ currency: 'GBP', fee: 0, total: 0, paid: 0, late: 0, owed: 0 }];
  return <>{shown.map((b) => <dl className="figures" key={b.currency}>
    {[first ? [first[0], first[1](b)] as const : [say('Accreditation amount', 'مبلغ الاعتماد'), b.fee] as const, [say('Total to collect', 'إجمالي المطلوب'), b.total] as const, [say('Paid', 'المدفوع'), b.paid] as const, [b.owed < 0 ? say('In credit', 'رصيد زائد') : say('Left to pay', 'المتبقي'), Math.abs(b.owed)] as const].map(([k, v], i) => <div key={k} className={i === 3 && b.owed > 0 ? 'owed' : undefined}><dt>{k}</dt><dd><Amount p={v} currency={b.currency} lang={lang} />{i === 3 && b.late > 0 && <span className="late">{say('Overdue: ', 'متأخر: ')}<Amount p={b.late} currency={b.currency} lang={lang} /></span>}</dd></div>)}</dl>)}</>;
}

export function InvoiceTable({ lang, rows, staff, names }: { lang: Lang; rows: Bill[]; staff?: boolean; names?: boolean }) {
  const say = words(lang);
  return <div className="scroll" tabIndex={0} role="region" aria-label={say('Invoices', 'الفواتير')}><table>
    <thead><tr><th>{say('Invoice', 'الفاتورة')}</th>{names && <th>{say('Company', 'الشركة')}</th>}<th>{say('Dates', 'التواريخ')}</th><th>{say('Total', 'المجموع')}</th><th>{say('Status', 'الحالة')}</th>{staff && <th>{say('Actions', 'إجراءات')}</th>}</tr></thead>
    <tbody>{rows.map((i) => <tr key={i.id}>
      <td><b><bdi>{i.number}</bdi></b><br /><span className="muted">{i.kind === 'final' ? say('Invoice', 'فاتورة نهائية') : say('Proforma', 'فاتورة مبدئية')}</span><br /><a href={`/api/invoices/${i.id}`} target="_blank">{say('Open PDF', 'فتح PDF')}</a></td>
      {names && <td><Link href={`/${lang}/staff/finance/${i.providerId}`}><bdi>{i.buyer.name}</bdi></Link></td>}
      <td>{day(i.issuedOn, lang)}{i.dueOn && <><br /><span className="muted">{i.kind === 'final' ? say('Due ', 'تستحق ') : say('Valid until ', 'صالحة حتى ')}{day(i.dueOn, lang)}</span></>}</td>
      <td><Amount p={pence(i.total)} currency={i.currency} lang={lang} />{i.paid > 0 && i.state !== 'paid' && <><br /><span className="muted">{say('Paid ', 'دُفع ')}<Amount p={i.paid} currency={i.currency} lang={lang} /></span></>}</td>
      <td><InvoiceTag state={i.state} lang={lang} />{staff && i.cancelReason && <><br /><span className="muted" dir="auto">{i.cancelReason}</span></>}</td>
      {staff && <td>
        {i.state === 'proforma' && <ActionForm compact lang={lang} action={finalise.bind(null, lang, i.id)} submit={say('Make the final invoice', 'إصدار الفاتورة النهائية')} busy="…" className="link-btn" />}
        {!i.cancelledAt && !i.finalId && <details className="sure"><summary>{say('Cancel', 'إلغاء')}</summary><ActionForm compact lang={lang} action={cancelInvoice.bind(null, lang, i.id)} submit={say('Cancel this invoice', 'إلغاء هذه الفاتورة')} busy="…" className="btn line"><Field id={`r-${i.id}`} name="reason" label={say('Reason', 'السبب')} maxLength={200} dir="auto" autoComplete="off" /></ActionForm></details>}</td>}</tr>)}</tbody></table></div>;
}

export function PaymentTable({ lang, rows, bills, staff, names }: { lang: Lang; rows: Payment[]; bills?: Map<string, string>; staff?: boolean; names?: Map<string, string> }) {
  const say = words(lang);
  return <div className="scroll" tabIndex={0} role="region" aria-label={say('Payments', 'الدفعات')}><table>
    <thead><tr><th>{say('Date', 'التاريخ')}</th>{names && <th>{say('Company', 'الشركة')}</th>}<th>{say('Amount', 'المبلغ')}</th><th>{say('Method', 'الطريقة')}</th><th>{say('For', 'مقابل')}</th>{staff && <th>{say('Actions', 'إجراءات')}</th>}</tr></thead>
    <tbody>{rows.map((p) => <tr key={p.id}><td>{day(p.paidOn, lang)}</td>{names && <td><Link href={`/${lang}/staff/finance/${p.providerId}`}><bdi>{names.get(p.providerId)}</bdi></Link></td>}
      <td>{p.voidedAt ? <s><Amount p={pence(p.amount)} currency={p.currency} lang={lang} /></s> : <b><Amount p={pence(p.amount)} currency={p.currency} lang={lang} /></b>}</td>
      <td>{methodText[p.method][lang]}{p.reference && <><br /><span className="muted"><bdi>{p.reference}</bdi></span></>}</td><td>{p.invoiceId ? <bdi>{bills?.get(p.invoiceId)}</bdi> : say('General payment', 'دفعة عامة')}</td>
      {staff && <td>{p.voidedAt ? <span className="muted">{say('Removed: ', 'أُلغيت: ')}<bdi>{p.voidReason}</bdi></span> : <details className="sure"><summary>{say('Entered by mistake', 'سُجّلت بالخطأ')}</summary><ActionForm compact lang={lang} action={voidPayment.bind(null, lang, p.id)} submit={say('Remove this payment', 'إلغاء هذه الدفعة')} busy="…" className="btn line"><Field id={`v-${p.id}`} name="reason" label={say('Reason', 'السبب')} maxLength={200} dir="auto" autoComplete="off" /></ActionForm></details>}</td>}</tr>)}</tbody></table></div>;
}

export const openCharges = (list: Charge[]) => list.filter((c) => !c.invoiceId);
/** Everything about one company's money, for the administrator and the accountant. */
export async function MoneyFile({ lang, provider: p, data }: { lang: Lang; provider: typeof providers.$inferSelect; data: Money }) {
  const say = words(lang); const optional = say('(optional)', '(اختياري)'); const waiting = openCharges(data.charges); const own = data.charges.filter((c) => !c.fromInvoice); const unpaid = data.invoices.filter((i) => ['unpaid', 'part', 'overdue'].includes(i.state)); const set = await invoiceSettings();
  const base = data.balances[0]?.currency ?? 'GBP'; const money3 = Object.entries(currencies).map(([k, v]): [string, string] => [k, v[lang]]); const key = <input type="hidden" name="key" value={randomUUID()} />;
  return (
    <div id="money">
      <Figures lang={lang} list={data.balances} />
      <div className="group"><div className="stack"><h2>{say('Amounts to collect', 'المبالغ المطلوبة')}</h2><p className="muted">{say('The accreditation fee and anything else this company has to pay.', 'مبلغ الاعتماد وأي مبلغ آخر على الشركة.')}</p></div><div className="stack">
        {own.length > 0 && <ul className="plain-list">{own.map((c) => <li key={c.id}><b><Amount p={pence(c.amount)} currency={c.currency} lang={lang} /></b> <bdi>{c.label}</bdi> <span className="muted">{chargeText[c.kind][lang]}{c.dueOn && <>{say(', due ', '، يستحق ')}{day(c.dueOn, lang)}</>}{c.invoiceId && <>{say(', ', '، ')}<bdi>{data.invoices.find((i) => i.id === c.invoiceId)?.number}</bdi></>}</span>{!c.invoiceId && <ActionForm compact lang={lang} action={removeCharge.bind(null, lang, c.id)} submit={say('Remove', 'حذف')} busy="…" className="link-btn" />}</li>)}</ul>}
        <details className="add" open={!data.charges.length}><summary>{say('Add an amount', 'إضافة مبلغ')}</summary><ActionForm lang={lang} action={addCharge.bind(null, lang, p.id)} submit={say('Add amount', 'إضافة المبلغ')} busy="…" resetOnOk>{key}
          <div className="pair"><SelectField id="c-kind" name="kind" label={say('What is it for?', 'مقابل ماذا؟')} options={(['accreditation', 'renewal', 'certificates', 'other'] as const).map((k) => [k, chargeText[k][lang]])} defaultValue="accreditation" /><Field id="c-label" name="label" label={say('Description on the invoice', 'الوصف على الفاتورة')} optional={optional} maxLength={120} dir="auto" autoComplete="off" /></div>
          <div className="pair"><Field id="c-amount" name="amount" label={say('Amount', 'المبلغ')} inputMode="decimal" maxLength={20} dir="ltr" autoComplete="off" /><SelectField id="c-cur" name="currency" label={say('Currency', 'العملة')} options={money3} defaultValue={base} /></div>
          <Field id="c-due" name="dueOn" type="date" label={say('Due on', 'تاريخ الاستحقاق')} optional={optional} /></ActionForm></details></div></div>

      <div className="block" id="invoices"><h2>{say('Invoices', 'الفواتير')}</h2>{data.invoices.length ? <InvoiceTable lang={lang} rows={data.invoices} staff /> : <p>{say('None yet.', 'لا توجد فواتير بعد.')}</p>}
        <details className="add"><summary>{say('New invoice', 'فاتورة جديدة')}</summary><ActionForm lang={lang} action={makeInvoice.bind(null, lang, p.id)} submit={say('Issue the invoice', 'إصدار الفاتورة')} busy="…" resetOnOk>{key}
          <div className="pair"><SelectField id="i-kind" name="kind" label={say('Type', 'النوع')} options={[['proforma', say('Proforma, before payment', 'مبدئية (Proforma) قبل الدفع')], ['final', say('Final invoice', 'نهائية')]]} defaultValue="proforma" /><SelectField id="i-cur" name="currency" label={say('Currency', 'العملة')} options={money3} defaultValue={waiting[0]?.currency ?? base} /></div>
          {waiting.length > 0 && <fieldset className="field plain-set"><legend>{say('Amounts waiting for an invoice', 'مبالغ لم تصدر لها فاتورة')}</legend>{waiting.map((c) => <Tick key={c.id} name="charge" value={c.id} defaultChecked={c.currency === waiting[0].currency}><bdi>{c.label}</bdi>, <Amount p={pence(c.amount)} currency={c.currency} lang={lang} /></Tick>)}</fieldset>}
          <fieldset className="field plain-set"><legend>{say('Other lines', 'أسطر أخرى')}</legend><span className="hint">{say('For a discount, write the amount with a minus, such as -50.', 'للخصم اكتب المبلغ بإشارة ناقص، مثل -50.')}</span>{[1, 2, 3, 4, 5].map((n) => <div className="pair" key={n}><Field name={`text${n}`} label={say(`Line ${n}`, `السطر ${n}`)} maxLength={120} dir="auto" autoComplete="off" /><Field name={`amount${n}`} label={say('Amount', 'المبلغ')} inputMode="text" maxLength={20} dir="ltr" autoComplete="off" /></div>)}</fieldset>
          <div className="pair"><Field id="i-due" name="dueOn" type="date" min={today()} label={say('Pay by, or valid until', 'موعد الدفع أو نهاية الصلاحية')} optional={optional} /><AreaField name="note" label={say('Note on the invoice', 'ملاحظة على الفاتورة')} optional={optional} rows={2} maxLength={300} /></div>
          {set.vat && Number(set.vatRate) > 0 && <Tick name="vat">{say(`Add VAT at ${Number(set.vatRate)}%`, `إضافة ضريبة القيمة المضافة ${Number(set.vatRate)}%`)}</Tick>}
          {mailReady() && p.organisationId && <Tick name="tell">{say('Tell the company by email', 'إبلاغ الشركة بالبريد')}</Tick>}
          {!set.bank && <p className="notice">{say('No payment details are saved, so the invoice will not say how to pay. ', 'لم تُحفظ بيانات الدفع، فلن توضح الفاتورة طريقة الدفع. ')}<Link href={`/${lang}/staff/invoices#details`}>{say('Payment details', 'بيانات الدفع')}</Link></p>}<div className="gap" /></ActionForm></details></div>

      <div className="block" id="payments"><h2>{say('Payments received', 'الدفعات المستلمة')}</h2>{data.payments.length ? <PaymentTable lang={lang} rows={data.payments} staff bills={new Map(data.invoices.map((i) => [i.id, i.number]))} /> : <p>{say('None yet.', 'لا توجد دفعات بعد.')}</p>}
        <details className="add"><summary>{say('Record a payment', 'تسجيل دفعة')}</summary><ActionForm lang={lang} action={addPayment.bind(null, lang, p.id)} submit={say('Record payment', 'تسجيل الدفعة')} busy="…" resetOnOk>{key}
          <SelectField id="p-inv" name="invoiceId" label={say('For which invoice?', 'مقابل أي فاتورة؟')} options={[['', say('None, a general payment', 'من دون فاتورة، دفعة عامة')], ...unpaid.map((i): [string, string] => [i.id, `${i.number} (${say('left', 'المتبقي')} ${money(pence(i.total) - i.paid, i.currency, lang)})`])]} defaultValue={unpaid[0]?.id ?? ''} />
          <div className="pair"><Field id="p-amount" name="amount" label={say('Amount', 'المبلغ')} inputMode="decimal" maxLength={20} dir="ltr" autoComplete="off" /><SelectField id="p-cur" name="currency" label={say('Currency', 'العملة')} options={money3} defaultValue={unpaid[0]?.currency ?? base} /></div>
          <div className="pair"><Field id="p-on" name="paidOn" type="date" max={today()} label={say('Received on', 'تاريخ الاستلام')} defaultValue={today()} /><SelectField id="p-how" name="method" label={say('Method', 'الطريقة')} options={Object.entries(methodText).map(([k, v]) => [k, v[lang]])} defaultValue="bank" /></div>
          <Field id="p-ref" name="reference" label={say('Reference or note', 'المرجع أو ملاحظة')} optional={optional} maxLength={120} dir="auto" autoComplete="off" /></ActionForm></details></div>
    </div>
  );
}
