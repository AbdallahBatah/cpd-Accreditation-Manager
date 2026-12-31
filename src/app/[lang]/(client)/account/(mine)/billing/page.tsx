import { redirect } from 'next/navigation';
import { StatementView } from '@/components/Account';
import { Amount, Figures, InvoiceTable, openCharges, PaymentTable } from '@/components/Money';
import { ExportLinks } from '@/components/ExportLinks';
import { day } from '@/components/RecordResult';
import { requireClient } from '@/lib/access';
import { words } from '@/lib/form';
import { moneyOf, pence } from '@/lib/money';
import { cardReady } from '@/lib/stripe';
import { one, read, type PageParams } from '@/lib/page';
import { providerOf } from '@/lib/providers';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'الفواتير والدفعات' : 'Invoices and payments' });
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { organisation, membership } = await requireClient(lang);
  if (!['owner', 'finance'].includes(membership.role)) redirect(`/${lang}/account`);
  const p = await providerOf(organisation.id); const data = p && await moneyOf(p.id); const waiting = data ? openCharges(data.charges) : []; const got = data?.payments.filter((x) => !x.voidedAt) ?? [];
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Invoices and payments', 'الفواتير والدفعات')}</h1>
      {one((await searchParams).paid) === '1' && <p className="notice good" role="status">{say('Thank you. Your payment appears here as soon as the bank confirms it, usually within a minute.', 'شكراً لك. تظهر دفعتك هنا بعد تأكيد البنك، وغالباً خلال دقيقة.')}</p>}
      {!data || (!data.charges.length && !data.invoices.length && !got.length) ? <p>{say('Nothing here yet. Your invoices will appear on this page.', 'لا يوجد شيء بعد. ستظهر فواتيرك في هذه الصفحة.')}</p> : <>
        <Figures lang={lang} list={data.balances} />
        <div className="block"><h2>{say('Your invoices', 'فواتيرك')}</h2><ExportLinks lang={lang} list="my-money" />{data.invoices.length ? <InvoiceTable lang={lang} rows={data.invoices} card={cardReady()} got={got} /> : <p>{say('None yet.', 'لا توجد فواتير بعد.')}</p>}</div>
        <StatementView lang={lang} data={data} provider={p!.id} />
        {waiting.length > 0 && <div className="block"><h2>{say('Not invoiced yet', 'مبالغ لم تصدر لها فاتورة بعد')}</h2><ul className="plain-list">{waiting.map((c) => <li key={c.id}><b><Amount p={pence(c.amount)} currency={c.currency} lang={lang} /></b> <bdi>{c.label}</bdi>{c.dueOn && <span className="muted"> {say('due ', 'يستحق ')}{day(c.dueOn, lang)}</span>}</li>)}</ul></div>}
        <div className="block" id="payments"><h2>{say('Your payments', 'دفعاتك')}</h2>{got.length ? <PaymentTable lang={lang} rows={got} bills={new Map(data.invoices.map((i) => [i.id, i.number]))} /> : <p>{say('None recorded yet.', 'لم تُسجّل أي دفعة بعد.')}</p>}</div></>}
    </div></section>
  );
}
