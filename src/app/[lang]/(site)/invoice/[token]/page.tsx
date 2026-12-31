import { eq } from 'drizzle-orm';
import { day } from '@/components/RecordResult';
import { Rows } from '@/components/ui';
import { db } from '@/db';
import { invoices } from '@/db/schema';
import { words } from '@/lib/form';
import { money, pence } from '@/lib/money';
import { read, type PageParams } from '@/lib/page';

export const dynamic = 'force-dynamic';
type P = PageParams<{ token: string }>;
export const generateMetadata = async ({ params }: P) => ({ title: (await read(params)).ar ? 'التحقق من فاتورة' : 'Check an invoice', robots: { index: false }, referrer: 'no-referrer' as const });

/** The address in the QR code of an invoice. It repeats what is printed, and never says whether the bill was paid. */
export default async function Page({ params }: P) {
  const { lang } = await read(params); const say = words(lang); const { token } = await params;
  const [i] = /^[\w-]{20,40}$/.test(token) ? await db().select().from(invoices).where(eq(invoices.token, token)) : [];
  return (
    <section className="band sheet"><div className="wrap prose-wide">
      <h1>{!i ? say('We did not find this invoice', 'لم نجد هذه الفاتورة') : i.cancelledAt ? say('This invoice was cancelled', 'هذه الفاتورة ملغاة') : say('This invoice was issued by us', 'هذه الفاتورة صادرة عنا')}</h1>
      <p className="lead">{!i ? say('Do not pay it before you have contacted us.', 'لا تدفعها قبل أن تتواصل معنا.') : i.cancelledAt ? say('Do not pay it. Contact us if you have already done so.', 'لا تدفعها. تواصل معنا إذا كنت قد دفعتها.') : say('Compare these details with the ones on your copy.', 'قارن هذه البيانات بما هو مكتوب على نسختك.')}</p>
      {i && <div className="sheet-body"><Rows rows={[
        [say('Number', 'الرقم'), <bdi key="n">{i.number}</bdi>], [say('Type', 'النوع'), i.kind === 'final' ? say('Invoice', 'فاتورة') : say('Proforma invoice', 'فاتورة مبدئية')],
        [say('Billed to', 'إلى'), <bdi key="b">{i.buyer.name}</bdi>], [say('Issued on', 'تاريخ الإصدار'), day(i.issuedOn, lang)], [say('Total', 'المجموع'), <bdi key="t">{money(pence(i.total), i.currency, lang)}</bdi>],
      ]} /></div>}
    </div></section>
  );
}
