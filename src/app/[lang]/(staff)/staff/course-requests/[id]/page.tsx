import { randomUUID } from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { activateCourse, answerCourse, invoiceCourse } from '@/actions/course-requests';
import { ActionForm, AreaField, Field, SelectField, Tick } from '@/components/ActionForm';
import { categoryName } from '@/components/ApplicationParts';
import { PapersForm } from '@/components/PapersForm';
import { ActiveTag, StageTag, UploadNote } from '@/components/ProviderParts';
import { day } from '@/components/RecordResult';
import { Rows } from '@/components/ui';
import { services } from '@/content/services';
import { db } from '@/db';
import { courseRequests, providers, users } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { isId } from '@/lib/applications';
import { planFacts } from '@/lib/charging';
import { invoiceOf, openRequest, papersOf, requestText } from '@/lib/course-requests';
import { fileSize } from '@/lib/file-types';
import { words } from '@/lib/form';
import { currencies, invoiceSettings } from '@/lib/money';
import { one, read, type PageParams } from '@/lib/page';
import { newCourseReference, today, yearFrom } from '@/lib/providers';
import { scanReady } from '@/lib/scan';
import { staffTitle } from '@/lib/staff-pages';
import { stamp } from '@/lib/stamp';

export const generateMetadata = staffTitle('/course-requests');
export default async function Page({ params, searchParams }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const { id } = await params; const say = words(lang); const me = await requireStaff(lang, ['administration', 'finance']);
  const [w] = isId(id) ? await db().select({ r: courseRequests, p: providers, by: users.name }).from(courseRequests).innerJoin(providers, eq(providers.id, courseRequests.providerId)).innerJoin(users, eq(users.id, courseRequests.createdBy)).where(eq(courseRequests.id, id)).orderBy(desc(courseRequests.createdAt)) : []; if (!w) notFound();
  const { r, p, by } = w; const [papers, plan, bill, set] = await Promise.all([papersOf([id]), planFacts(p, lang), invoiceOf(r.invoiceId), invoiceSettings()]); const open = openRequest.includes(r.state); const optional = say('(optional)', '(اختياري)'); const has = (x: string) => (me.roles as string[]).includes(x); const now = today(); const until = yearFrom(now);
  return <section className="band sheet"><div className="wrap">
    <p><Link href={`/${lang}/staff/course-requests`}>{say('All course requests', 'كل طلبات الدورات')}</Link></p><h1 className="acct-title"><bdi>{r.title}</bdi></h1>
    <p><span className={`status ${r.state === 'active' ? 'active' : 'plainly'}`}>{requestText[r.state][lang]}</span> {r.recordId && me.full && <Link href={`/${lang}/staff/courses/${r.recordId}`}>{say('Open the accredited course', 'افتح الدورة المعتمدة')}</Link>}</p><UploadNote result={one((await searchParams).upload)} lang={lang} />
    {open && bill?.settled && <p className="notice good">{say('The invoice is paid. You can activate the course.', 'الفاتورة مدفوعة، ويمكنك تفعيل الدورة.')}</p>}
    <div className="split lean"><div className="stack"><h2 className="mid">{say('The course', 'الدورة')}</h2><Rows tight rows={([[say('Category', 'الفئة'), categoryName(r.category, lang)], [say('Hours', 'الساعات'), Number(r.hours)], [say('Delivery', 'طريقة التقديم'), r.deliveryMode], [say('Language', 'اللغة'), r.language], [say('Trainers', 'المدربون'), r.trainers], [say('First start date', 'أول موعد بدء'), r.startsOn && day(r.startsOn, lang)], [say('Expected learners', 'المتدربون المتوقعون'), r.learners], [say('Sent', 'الإرسال'), `${stamp(r.createdAt, lang)}, ${by}`]] as [string, React.ReactNode][]).filter(([, v]) => v)} /><p dir="auto" style={{ whiteSpace: 'pre-wrap' }}>{r.about}</p></div>
      <div className="frame"><div className="in stack"><h2 className="mid">{me.full ? <Link href={`/${lang}/staff/providers/${p.id}`}><bdi>{p.name}</bdi></Link> : <bdi>{p.name}</bdi>}</h2><p><StageTag p={p} lang={lang} /> <ActiveTag p={p} lang={lang} /></p><Rows tight rows={[...plan, ...(p.accreditedUntil ? [[say('Accredited until', 'معتمد حتى'), day(p.accreditedUntil, lang)] as [string, string]] : [])]} /></div></div></div>
    <div className="group" id="papers"><div className="stack"><h2>{say('Documents', 'المستندات')}</h2>{papers.length > 0 && !scanReady() && <p className="muted">{say('These files were not checked for viruses, because that service is not connected.', 'لم تُفحص هذه الملفات من الفيروسات، لأن خدمة الفحص غير متصلة.')}</p>}</div><div className="stack">{papers.length ? <ul className="plain-list">{papers.map((f) => <li key={f.id}><a href={`/api/provider-files/${f.id}`}><bdi>{f.name}</bdi></a> <span className="muted">{fileSize(f.size, lang)}, {stamp(f.createdAt, lang)}</span></li>)}</ul> : <p>{say('None yet.', 'لا يوجد بعد.')}</p>}{open && me.full && <PapersForm lang={lang} request={id} />}</div></div>
    {r.staffNote && <div className="group"><h2>{say('Your last note to the provider', 'آخر ملاحظة أرسلتموها للمزوّد')}</h2><p dir="auto" style={{ whiteSpace: 'pre-wrap' }}>{r.staffNote}</p></div>}
    {open && has('administration') && <div className="group" id="answer"><div className="stack"><h2>{say('Answer', 'الرد')}</h2><p className="muted">{say('Take these steps in any order. The provider gets an email each time.', 'نفّذ هذه الخطوات بأي ترتيب. يصل المزوّد بريد في كل مرة.')}</p></div>
      <ActionForm key={r.state} lang={lang} action={answerCourse.bind(null, lang, id)} submit={say('Send the answer', 'إرسال الرد')} busy="…"><SelectField id="a-to" name="to" label={say('Answer', 'الرد')} empty={say('Choose an answer', 'اختر الرد')} options={[['accepted', say('Accept, and activate later', 'قبول، والتفعيل لاحقاً')], ['papers', say('Ask for documents', 'طلب مستندات')], ['declined', say('Decline', 'رفض')]]} /><AreaField id="a-note" name="note" label={say('Note to the provider', 'ملاحظة للمزوّد')} hint={say('The documents you need, or the reason.', 'المستندات المطلوبة أو السبب.')} rows={3} maxLength={2000} /></ActionForm></div>}
    {open && has('finance') && <div className="group" id="invoice"><div className="stack"><h2>{say('Invoice', 'الفاتورة')}</h2>{bill && <p><a href={`/api/invoices/${bill.id}`} target="_blank"><bdi>{bill.number}</bdi></a> <span className="muted">{bill.cancelledAt ? say('Cancelled', 'ملغاة') : bill.settled ? say('Paid', 'مدفوعة') : say('Not paid yet', 'لم تُدفع بعد')}</span></p>}<p><Link href={`/${lang}/staff/finance/${p.id}`}>{say('Record a payment', 'تسجيل دفعة')}</Link></p></div>
      <details className="add" open={!bill}><summary>{bill ? say('Send another invoice', 'إرسال فاتورة أخرى') : say('Send an invoice', 'إرسال فاتورة')}</summary><ActionForm lang={lang} action={invoiceCourse.bind(null, lang, id)} submit={say('Issue and send', 'إصدار وإرسال')} busy="…"><input type="hidden" name="key" value={randomUUID()} />
        <div className="pair"><Field id="i-amount" name="amount" label={say('Amount', 'المبلغ')} inputMode="decimal" maxLength={20} dir="ltr" autoComplete="off" /><SelectField id="i-cur" name="currency" label={say('Currency', 'العملة')} options={Object.entries(currencies).map(([k, v]) => [k, v[lang]])} defaultValue={p.unitCurrency ?? 'GBP'} /></div>
        <div className="pair"><SelectField id="i-kind" name="kind" label={say('Type', 'النوع')} options={[['proforma', say('Proforma', 'مبدئية')], ['final', say('Final', 'نهائية')]]} defaultValue="final" /><Field id="i-due" name="dueOn" type="date" label={say('Due on', 'الاستحقاق')} optional={optional} /></div>
        {set.vat && Number(set.vatRate) > 0 && <><Tick name="vat">{say(`Add VAT ${set.vatRate}%`, `إضافة الضريبة ${set.vatRate}%`)}</Tick><div className="gap" /></>}<AreaField id="i-note" name="note" label={say('Note to the provider', 'ملاحظة للمزوّد')} optional={optional} rows={2} maxLength={2000} /></ActionForm></details></div>}
    {open && me.full && <div className="group" id="activate"><div className="stack"><h2>{say('Activate the course', 'تفعيل الدورة')}</h2><p className="muted">{say('It goes on the public register at once, and the provider can issue its certificates.', 'تظهر في السجل العام فوراً، ويستطيع المزوّد إصدار شهاداتها.')}</p>{bill && !bill.settled && !bill.cancelledAt && <p className="notice">{say(`Invoice ${bill.number} is not paid yet.`, `الفاتورة ${bill.number} لم تُدفع بعد.`)}</p>}</div>
      <ActionForm lang={lang} action={activateCourse.bind(null, lang, id)} submit={say('Activate', 'تفعيل')} busy="…"><Field id="c-title" name="title" label={say('Course name', 'اسم الدورة')} defaultValue={r.title} maxLength={300} dir="auto" autoComplete="off" />
        <div className="pair"><SelectField id="c-cat" name="category" label={say('Category', 'الفئة')} options={services.map((x) => [x.slug, x.name[lang]])} defaultValue={r.category} /><Field id="c-hours" name="hours" label={say('Approved CPD hours', 'ساعات CPD المعتمدة')} defaultValue={String(Number(r.hours))} inputMode="decimal" maxLength={10} dir="ltr" autoComplete="off" /></div>
        <div className="pair"><Field id="c-from" name="issuedOn" type="date" label={say('Accredited from', 'معتمدة من')} defaultValue={now} /><Field id="c-to" name="expiresOn" type="date" label={say('Until', 'حتى')} defaultValue={until} /></div>
        <div className="pair"><Field id="c-ref" name="reference" label={say('Reference', 'الرقم المرجعي')} defaultValue={newCourseReference()} maxLength={60} dir="ltr" autoComplete="off" /><Field id="c-most" name="certLimit" label={say('Most certificates for this course', 'أقصى عدد شهادات لهذه الدورة')} optional={optional} inputMode="numeric" maxLength={7} dir="ltr" autoComplete="off" /></div>
        <AreaField id="c-note" name="note" label={say('Note to the provider', 'ملاحظة للمزوّد')} optional={optional} rows={2} maxLength={2000} /><Tick name="decided">{say('This course was reviewed and approved.', 'رُوجعت هذه الدورة وتمت الموافقة عليها.')}</Tick><div className="gap" /></ActionForm></div>}
  </div></section>;
}
