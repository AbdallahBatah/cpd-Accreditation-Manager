import { randomUUID } from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { askForCourse, withdrawCourse } from '@/actions/course-requests';
import { ActionForm, AreaField, Field, SelectField } from '@/components/ActionForm';
import { ExportLinks } from '@/components/ExportLinks';
import { UploadNote } from '@/components/ProviderParts';
import { PapersForm } from '@/components/PapersForm';
import { services } from '@/content/services';
import { db } from '@/db';
import { courseRequests } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { planFacts } from '@/lib/charging';
import { openRequest, papersOf, requestNext, requestText } from '@/lib/course-requests';
import { fileSize } from '@/lib/file-types';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { providerOf } from '@/lib/providers';
import { stamp } from '@/lib/stamp';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'طلب دورة جديدة' : 'New courses' });
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const s = await searchParams; const { organisation, membership } = await requireClient(lang); const p = await providerOf(organisation.id); const optional = say('(optional)', '(اختياري)');
  const may = ['owner', 'editor'].includes(membership.role); const open = !!p && p.active && !['applied', 'rejected', 'suspended'].includes(p.stage);
  const list = p ? await db().select().from(courseRequests).where(eq(courseRequests.providerId, p.id)).orderBy(desc(courseRequests.createdAt)).limit(200) : []; const papers = await papersOf(list.map((r) => r.id)); const plan = p && open ? await planFacts(p, lang) : [];
  return <section className="band sheet"><div className="wrap">
    <h1 className="acct-title">{say('New courses', 'طلب دورة جديدة')}</h1><p>{say('Ask us to accredit another course. You can issue its certificates as soon as we activate it.', 'اطلب اعتماد دورة أخرى. وبعد أن نفعّلها تستطيع إصدار شهاداتها.')}</p>
    {one(s.done) === '1' && <p className="notice good" role="status">{say('Your request was sent. You can add documents to it below.', 'أُرسل طلبك. يمكنك إضافة مستندات إليه أدناه.')}</p>}<UploadNote result={one(s.upload)} lang={lang} />
    {plan.length > 0 && <p className="muted">{plan[2].join(say(': ', ': '))}</p>}
    {list.length > 0 && <div className="block"><h2>{say('Your requests', 'طلباتك')}</h2><ExportLinks lang={lang} list="my-course-requests" />{list.map((r) => { const mine = papers.filter((f) => f.requestId === r.id); const live = openRequest.includes(r.state); return <article className="group" key={r.id} id={`r-${r.id}`}>
      <div className="stack"><h3><bdi>{r.title}</bdi></h3><p><span className={`status ${r.state === 'active' ? 'active' : r.state === 'papers' ? 'suspended' : live ? 'plainly' : ''}`}>{requestText[r.state][lang]}</span></p><p className="muted">{stamp(r.createdAt, lang)}. {say(`${Number(r.hours)} hours`, `${Number(r.hours)} ساعة`)}</p></div>
      <div className="stack"><p>{requestNext[r.state][lang]}</p>{r.staffNote && <p className="notice" dir="auto" style={{ whiteSpace: 'pre-wrap' }}>{r.staffNote}</p>}
        {r.state === 'invoiced' && <p><Link className="btn" href={`/${lang}/account/billing`}>{say('Open your invoices', 'افتح فواتيرك')}</Link></p>}{r.state === 'active' && r.recordId && <p><Link className="btn" href={`/${lang}/account/certificates/issue?course=${r.recordId}`}>{say('Issue certificates', 'إصدار شهادات')}</Link></p>}
        {mine.length > 0 && <ul className="plain-list">{mine.map((f) => <li key={f.id}><a href={`/api/provider-files/${f.id}`}><bdi>{f.name}</bdi></a> <span className="muted">{fileSize(f.size, lang)}</span></li>)}</ul>}
        {live && may && <PapersForm lang={lang} request={r.id} open={r.state === 'papers'} />}
        {['sent', 'accepted', 'papers'].includes(r.state) && may && <ActionForm compact lang={lang} action={withdrawCourse.bind(null, lang, r.id)} submit={say('Withdraw this request', 'سحب هذا الطلب')} busy="…" className="link-btn" />}</div></article>; })}</div>}
    {!open ? <p className="notice">{say('Your first courses go into your application. ', 'تُضاف دوراتك الأولى في طلب الاعتماد. ')}<Link href={`/${lang}/account/applications`}>{say('Go to applications', 'انتقل إلى الطلبات')}</Link></p> : may && <div className="group" id="add"><div className="stack"><h2>{say('Ask for a course', 'طلب اعتماد دورة')}</h2><p className="muted">{say('After you send it, you can upload documents such as the outline or the trainer’s CV.', 'بعد الإرسال يمكنك رفع مستندات مثل محتوى الدورة أو سيرة المدرب.')}</p></div>
      <ActionForm lang={lang} action={askForCourse.bind(null, lang)} submit={say('Send the request', 'إرسال الطلب')} busy="…"><input type="hidden" name="key" value={randomUUID()} />
        <Field name="title" label={say('Course name', 'اسم الدورة')} maxLength={300} dir="auto" autoComplete="off" />
        <div className="pair"><SelectField name="category" label={say('Category', 'الفئة')} empty={say('Choose a category', 'اختر الفئة')} options={services.map((x) => [x.slug, x.name[lang]])} /><Field name="hours" label={say('Learning hours', 'عدد الساعات')} inputMode="decimal" maxLength={10} dir="ltr" autoComplete="off" /></div>
        <div className="pair"><Field name="deliveryMode" label={say('Delivery', 'طريقة التقديم')} optional={optional} hint={say('Such as online or in a classroom', 'مثل عن بعد أو في قاعة')} maxLength={120} dir="auto" autoComplete="off" /><Field name="language" label={say('Language', 'اللغة')} optional={optional} maxLength={60} dir="auto" autoComplete="off" /></div>
        <div className="pair"><Field name="startsOn" type="date" label={say('First start date', 'أول موعد بدء')} optional={optional} /><Field name="learners" label={say('Expected learners', 'عدد المتدربين المتوقع')} optional={optional} inputMode="numeric" maxLength={7} dir="ltr" autoComplete="off" /></div>
        <Field name="trainers" label={say('Trainers', 'المدربون')} optional={optional} maxLength={400} dir="auto" autoComplete="off" /><AreaField name="about" label={say('What do learners gain, and who is it for?', 'ماذا يتعلم المتدرب، ولمن الدورة؟')} rows={5} maxLength={4000} /></ActionForm></div>}
  </div></section>;
}
