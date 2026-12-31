import { and, count, desc, eq, gte, ilike, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import Link from 'next/link';
import { saveInvoiceSettings } from '@/actions/money';
import { ActionForm, AreaField, Field } from '@/components/ActionForm';
import { Filters, isDay, likeText, PER_PAGE, pageOf, Pages, pick } from '@/components/Filters';
import { InvoiceTable } from '@/components/Money';
import { db } from '@/db';
import { invoiceKind, invoices } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { invoiceSettings, invoiceState, paidOf, pence, stateText } from '@/lib/money';
import { one, read, type PageParams } from '@/lib/page';
import { today } from '@/lib/providers';
import { staffTitle } from '@/lib/staff-pages';

const states = ['unpaid', 'part', 'overdue', 'paid', 'cancelled'] as const;
export const generateMetadata = staffTitle('/invoices');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const s = await searchParams;
  const { full } = await requireStaff(lang, ['finance']);
  const f = { q: one(s.q).trim().slice(0, 80), kind: one(s.kind), state: one(s.state), from: isDay(one(s.from)), to: isDay(one(s.to)) }; const page = pageOf(one(s.page)); const kind = pick(f.kind, invoiceKind.enumValues), state = pick(f.state, states); const now = today();
  const live = and(eq(invoices.kind, 'final'), isNull(invoices.cancelledAt)); const late = sql`coalesce(${invoices.dueOn} < ${now}, false)`; const open = sql`${paidOf} < ${invoices.total}`;
  const where = and(
    f.q ? or(ilike(invoices.number, likeText(f.q)), sql`${invoices.buyer}->>'name' ilike ${likeText(f.q)}`) : undefined, kind && eq(invoices.kind, kind), f.from ? gte(invoices.issuedOn, f.from) : undefined, f.to ? lte(invoices.issuedOn, f.to) : undefined,
    state === 'cancelled' ? isNotNull(invoices.cancelledAt) : state === 'paid' ? and(live, sql`${paidOf} >= ${invoices.total}`) : state === 'overdue' ? and(live, open, late) : state === 'part' ? and(live, open, sql`not ${late}`, sql`${paidOf} > 0`) : state === 'unpaid' ? and(live, sql`not ${late}`, sql`${paidOf} = 0`) : undefined);
  const [rows, [all], set] = await Promise.all([
    db().select({ i: invoices, paid: paidOf }).from(invoices).where(where).orderBy(desc(invoices.createdAt)).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db().select({ n: count() }).from(invoices).where(where), invoiceSettings()]);
  const path = `/${lang}/staff/invoices`;
  return (
    <section className="band sheet"><div className="wrap">
      <div className="title-line"><h1 className="acct-title">{say('Invoices', 'الفواتير')}</h1><Link className="btn" href={`/${lang}/staff/finance`}>{say('Choose a company to invoice', 'اختر شركة لإصدار فاتورة')}</Link></div>
      <Filters lang={lang} path={path} items={[
        { name: 'q', label: say('Number or company', 'الرقم أو الشركة'), value: f.q },
        { name: 'kind', label: say('Type', 'النوع'), value: kind ?? '', options: [['proforma', say('Proforma', 'مبدئية')], ['final', say('Final', 'نهائية')]] },
        { name: 'state', label: say('Status', 'الحالة'), value: state ?? '', options: states.map((v) => [v, stateText[v][lang]]) },
        { name: 'from', label: say('Issued from', 'صدرت من'), value: f.from, type: 'date' }, { name: 'to', label: say('Issued to', 'صدرت حتى'), value: f.to, type: 'date' }]} />
      <p className="muted" role="status">{say(`Invoices found: ${all.n}`, `عدد الفواتير: ${all.n}`)}</p>
      {rows.length > 0 && <InvoiceTable lang={lang} rows={rows.map(({ i, paid }) => ({ ...i, paid: pence(paid), state: invoiceState(i, pence(paid)) }))} names staff />}
      <Pages lang={lang} path={path} query={f} page={page} total={all.n} />
      <div className="group" id="details" style={{ marginTop: '2.5rem' }}><div className="stack"><h2>{say('Payment details on invoices', 'بيانات الدفع على الفواتير')}</h2><p className="muted">{say('Shown on new invoices. Invoices already issued do not change.', 'تظهر على الفواتير الجديدة، ولا تتغير الفواتير الصادرة.')}</p></div>
        {full ? <ActionForm lang={lang} action={saveInvoiceSettings.bind(null, lang)} submit={say('Save', 'حفظ')} busy="…">
          <AreaField name="bank" label={say('How to pay', 'طريقة الدفع')} hint={say('Such as the bank, account name and IBAN, each on its own line, up to 7.', 'مثل البنك واسم الحساب والآيبان، كل معلومة في سطر، حتى 7 أسطر.')} rows={5} maxLength={600} defaultValue={set.bank} />
          <div className="pair"><Field name="vat" label={say('VAT number', 'رقم ضريبة القيمة المضافة')} hint={say('Leave it empty if the company is not registered for VAT.', 'اتركه فارغاً إذا كانت الشركة غير مسجلة في الضريبة.')} defaultValue={set.vat} maxLength={30} dir="ltr" autoComplete="off" /><Field name="vatRate" label={say('VAT rate, %', 'نسبة الضريبة %')} hint={say('Offered on each new invoice.', 'تختار إضافتها عند كل فاتورة.')} defaultValue={set.vatRate} maxLength={5} inputMode="decimal" dir="ltr" autoComplete="off" /></div></ActionForm>
          : <p>{say('Only someone with full access can change these.', 'لا يغيّرها إلا من يملك الصلاحية الكاملة.')}</p>}</div>
    </div></section>
  );
}
