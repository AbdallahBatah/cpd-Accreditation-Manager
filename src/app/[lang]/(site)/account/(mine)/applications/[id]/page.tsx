import Link from 'next/link';
import { addActivity, askForQuote, cancelApplication, removeActivity, replyToRequest } from '@/actions/applications';
import { ActionForm, AreaField, Field, SelectField, Tick } from '@/components/ActionForm';
import { categoryName, Meter, StatusTag, Track } from '@/components/ApplicationParts';
import { openCategories } from '@/content/application-forms';
import { clientApplication, editable, maySeeEvidence, mayEdit, maySend, openRequests, progress, statusText, unsent } from '@/lib/applications';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { stamp } from '@/lib/stamp';

type P = PageParams<{ id: string }>;
export const generateMetadata = async ({ params }: P) => ({ title: (await read(params)).ar ? 'طلب الاعتماد' : 'Accreditation application' });
export default async function Page({ params, searchParams }: P) {
  const { lang } = await read(params); const say = words(lang); const { id } = await params;
  const { me, application: a, activities, files, requests } = await clientApplication(lang, id);
  const role = me.membership.role; const base = `/${lang}/account/applications/${id}`;
  const parts = activities.map((x) => ({ x, p: progress(x, files) }));
  const ready = parts.length > 0 && parts.every(({ p }) => p.done === p.total);
  const points = openRequests(requests); const unanswered = points.filter((q) => !q.repliedAt).length;
  const done = one((await searchParams).done);
  const canChange = unsent(a.status) && mayEdit(role);
  return (
    <section className="band sheet"><div className="wrap">
      <p className="back"><Link href={`/${lang}/account/applications`}>{say('All applications', 'كل الطلبات')}</Link></p>
      <div className="title-line"><h1>{say(`Application ${a.number}`, `الطلب ${a.number}`)}</h1><StatusTag status={a.status} lang={lang} /></div>
      <Track status={a.status} lang={lang} />
      {done === 'quote' && a.status === 'awaiting_quote' && <p className="notice good" role="status">{say('We have your request for a quotation.', 'استلمنا طلب عرض السعر.')}</p>}
      {done === 'sent' && a.status === 'submitted' && <p className="notice good" role="status">{say(`Application ${a.number} has been sent. We have emailed you a confirmation.`, `أُرسل الطلب ${a.number}. أرسلنا إليك تأكيداً بالبريد.`)}</p>}

      <div className="next"><p>{a.status === 'ready' && !ready ? say('The fee is settled. Some parts are still missing: complete them, then send.', 'سُوّيت الرسوم. ما زالت بعض الأجزاء ناقصة: أكملها ثم أرسل الطلب.') : statusText[a.status].client[lang]}</p>
        {a.status === 'cancelled' && a.cancelReason && a.cancelReason !== 'client' && <p>{say('Reason:', 'السبب:')} <span dir="auto">{a.cancelReason}</span></p>}
        {a.submittedAt && <p className="muted">{say('Last sent', 'آخر إرسال')}: {stamp(a.submittedAt, lang)}</p>}
        {a.status === 'draft' && parts.length > 0 && (maySend(role) ? <ActionForm compact action={askForQuote.bind(null, lang, id)} submit={say('Ask for a quotation', 'اطلب عرض السعر')} busy={say('Sending…', 'جارٍ الإرسال…')} /> : <p className="muted">{say('The account owner asks for the quotation.', 'يطلب صاحب الحساب عرض السعر.')}</p>)}
        {(a.status === 'ready' || a.status === 'needs_items') && (maySend(role) ? (ready && !unanswered ? <p><Link className="btn" href={`${base}/send`}>{a.status === 'ready' ? say('Review and send', 'راجع وأرسل') : say('Review and send again', 'راجع وأرسل مرة أخرى')}</Link></p> : null) : <p className="muted">{say('Only the account owner can send the application.', 'لا يمكن إرسال الطلب إلا لصاحب الحساب.')}</p>)}
      </div>

      {points.length > 0 && a.status === 'needs_items' && <div className="block">
        <h2>{say('What we need from you', 'ما نحتاجه منك')}</h2>
        <p>{say(`Please answer by ${points[0].dueOn}.`, `يرجى الرد قبل ${points[0].dueOn}.`)} {unanswered > 0 && say(`Points without an answer: ${unanswered}.`, `نقاط من دون رد: ${unanswered}.`)}</p>
        <ol className="points">{points.map((q) => { const about = activities.find((x) => x.id === q.activityId); return (
          <li key={q.id}>
            <p dir="auto" style={{ whiteSpace: 'pre-wrap' }}><b>{q.request}</b></p>
            {about && <p>{say('About', 'بخصوص')}: <Link href={`${base}/activities/${about.id}`}><bdi>{about.title}</bdi></Link></p>}
            {mayEdit(role) ? <ActionForm compact action={replyToRequest.bind(null, lang, id, q.id)} submit={say('Save answer', 'حفظ الرد')} busy="…" className="btn line"><AreaField name={`reply-${q.id}`} label={say('Your answer', 'ردك')} defaultValue={q.reply ?? ''} rows={3} maxLength={3000} /></ActionForm> : q.reply && <p dir="auto">{q.reply}</p>}
          </li>); })}</ol>
      </div>}

      <div className="block">
        <h2>{say('Activities', 'الأنشطة')}</h2>
        {!parts.length && <p>{say('Nothing here yet. Add the first activity below.', 'لا يوجد شيء بعد. أضف أول نشاط أدناه.')}</p>}
        {parts.map(({ x, p }) => (
          <article className="activity" key={x.id}>
            <div><h3>{maySeeEvidence(role) ? <Link href={`${base}/activities/${x.id}`}><bdi>{x.title}</bdi></Link> : <bdi>{x.title}</bdi>}</h3><p className="muted">{categoryName(x.category, lang)}</p></div>
            <Meter done={p.done} total={p.total} lang={lang} />
            <div className="quiet-actions">
              {maySeeEvidence(role) && <Link href={`${base}/activities/${x.id}`}>{editable(a.status) && mayEdit(role) ? (p.done === p.total ? say('Edit', 'تعديل') : say('Continue', 'متابعة')) : say('Read', 'عرض')}<span className="sr"> <bdi>{x.title}</bdi></span></Link>}
              {canChange && <details className="sure"><summary>{say('Remove', 'حذف')}<span className="sr"> <bdi>{x.title}</bdi></span></summary><p>{a.status === 'draft' ? say('This takes the activity and its files out of the application.', 'سيُحذف النشاط وملفاته من الطلب.') : say('This takes the activity out of the application, and you will need a new quotation.', 'سيُحذف النشاط من الطلب، وستحتاج إلى عرض سعر جديد.')}</p><ActionForm compact action={removeActivity.bind(null, lang, id, x.id)} submit={say('Yes, remove it', 'نعم، احذفه')} busy="…" className="btn line" /></details>}
            </div>
          </article>))}
      </div>

      {canChange && <div className="block frame"><div className="in">
        <h2 style={{ marginBottom: '1rem' }}>{say('Add an activity', 'أضف نشاطاً')}</h2>
        {a.status !== 'draft' && <p style={{ marginBottom: '1rem' }}>{say('Adding an activity now means you will need a new quotation.', 'إضافة نشاط الآن تعني أنك ستحتاج إلى عرض سعر جديد.')}</p>}
        <ActionForm action={addActivity.bind(null, lang, id)} submit={say('Add and fill in', 'أضف وابدأ التعبئة')} busy={say('Adding…', 'جارٍ الإضافة…')}>
          <div className="pair"><SelectField name="category" label={say('Category', 'الفئة')} empty={say('Choose', 'اختر')} options={openCategories.map((c) => [c, categoryName(c, lang)])} /><Field name="title" label={say('Title of the activity', 'عنوان النشاط')} dir="auto" maxLength={200} /></div>
        </ActionForm>
      </div></div>}

      {unsent(a.status) && maySend(role) && <details className="sure block"><summary>{say('Cancel this application', 'إلغاء هذا الطلب')}</summary><p>{say('You cannot reopen a cancelled application.', 'لا يمكن إعادة فتح طلب ملغى.')}</p><ActionForm compact action={cancelApplication.bind(null, lang, id)} submit={say('Cancel the application', 'إلغاء الطلب')} busy="…" className="btn line"><Tick name="sure">{say('I want to cancel it', 'أريد إلغاءه')}</Tick></ActionForm></details>}
    </div></section>
  );
}
