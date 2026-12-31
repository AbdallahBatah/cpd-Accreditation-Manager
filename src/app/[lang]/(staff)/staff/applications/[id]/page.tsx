import { and, eq, isNull } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { addRequest, cancelByStaff, checkFiles, closeRequest, markComplete, sendRequests, settle, undoSettlement } from '@/actions/review';
import { ActionForm, AreaField, Field, SelectField, Tick } from '@/components/ActionForm';
import { ActivityAnswers, categoryName, StatusTag } from '@/components/ApplicationParts';
import { Rows } from '@/components/ui';
import { countryName } from '@/content/countries';
import { db } from '@/db';
import { memberships, organisations, users } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { isId, openRequests, progress, readApplication, scopeOf } from '@/lib/applications';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { scanReady } from '@/lib/scan';
import { stamp } from '@/lib/stamp';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/applications');
export default async function Page({ params }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const say = words(lang); const { id } = await params;
  const { roles, full } = await requireStaff(lang, ['sales', 'finance', 'administration']);
  const all = isId(id) ? await readApplication(id) : null;
  if (!all || all.application.status === 'draft') notFound();
  const { application: a, activities, files, requests, settlement } = all;
  const [o] = await db().select().from(organisations).where(eq(organisations.id, a.organisationId));
  const [owner] = await db().select({ name: users.name, email: users.email }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(and(eq(memberships.organisationId, o.id), eq(memberships.role, 'owner'), isNull(memberships.revokedAt)));
  const [by] = settlement ? await db().select({ name: users.name }).from(users).where(eq(users.id, settlement.recordedBy)) : [];
  // Sales and finance work from the scope alone. Answers and files are for the administration.
  const admin = roles.includes('administration'); const finance = roles.includes('finance');
  // The client's unsent work stays private: answers and files open to staff only once the application has been sent.
  const sent = !!a.submittedAt;
  const waiting = files.filter((f) => !f.removedAt && f.scan === 'pending').length;
  const unsentPoints = requests.filter((q) => !q.sentAt); const open = openRequests(requests); const settled = requests.filter((q) => q.settledAt);
  const title = (x: string | null) => activities.find((v) => v.id === x)?.title;
  return (
    <section className="band sheet"><div className="wrap">
      <p className="back"><Link href={`/${lang}/staff/applications?status=${a.status}`}>{say('All applications', 'كل الطلبات')}</Link></p>
      <div className="title-line"><h1>{say(`Application ${a.number}`, `الطلب ${a.number}`)}</h1><StatusTag status={a.status} lang={lang} /></div>
      <Rows rows={[
        [say('Client', 'العميل'), <bdi key="c">{o.legalName}</bdi>],
        [say('Country', 'البلد'), countryName(o.country, lang)],
        [say('Owner', 'صاحب الحساب'), owner ? <span key="o"><bdi>{owner.name}</bdi> <a href={`mailto:${owner.email}`}><bdi>{owner.email}</bdi></a></span> : say('None', 'لا يوجد')],
        ...(a.submittedAt ? [[say('Last sent', 'آخر إرسال'), stamp(a.submittedAt, lang)] as [string, string]] : []),
        [say('Fee', 'الرسوم'), settlement ? <span key="f">{say('Settled', 'سُوّيت')}: {stamp(settlement.createdAt, lang)}, <bdi>{by?.name}</bdi><br /><span dir="auto" className="muted">{settlement.note}</span></span> : say('Not settled', 'لم تُسوَّ')],
        ...(a.cancelReason ? [[say('Cancelled because', 'سبب الإلغاء'), a.cancelReason === 'client' ? say('The client cancelled it', 'ألغاه العميل') : <span key="r" dir="auto">{a.cancelReason}</span>] as [string, React.ReactNode]] : []),
      ]} />

      <div className="block"><h2>{say(`Activities: ${activities.length}`, `الأنشطة: ${activities.length}`)}</h2>
        {activities.map((x) => { const p = progress(x, files); const missing = p.questions.length + p.evidence.length; return admin && sent ? (
          <details className="review" key={x.id} open={activities.length === 1}><summary><b><bdi>{x.title}</bdi></b> <span className="muted">{categoryName(x.category, lang)}. {missing ? say(`Missing: ${missing}`, `ناقص: ${missing}`) : say('Nothing missing', 'لا نواقص')}</span></summary><ActivityAnswers activity={x} form={p.form} files={files} lang={lang} /></details>
        ) : <p className="activity" key={x.id}><b><bdi>{x.title}</bdi></b> <span className="muted">{categoryName(x.category, lang)}</span></p>; })}
        {full && a.status === 'complete' && <div className="notice"><p><b>{say('After the accreditation decision', 'بعد صدور قرار الاعتماد')}</b><br />{say('Add each approved activity as an accredited course. The client can then issue its certificates.', 'أضف كل نشاط تمت الموافقة عليه كدورة معتمدة، ليتمكن العميل من إصدار شهاداتها.')}</p><ul className="plain-list">{activities.map((x) => <li key={x.id}><Link href={`/${lang}/staff/courses?activity=${x.id}#add`}>{say('Add as a course: ', 'إضافة كدورة: ')}<bdi>{x.title}</bdi></Link></li>)}</ul></div>}
        {admin && !sent && <p className="muted">{say('Details and files open here after the client sends the application.', 'تظهر البيانات والملفات هنا بعد أن يرسل العميل الطلب.')}</p>}
      </div>

      {finance && a.status === 'awaiting_quote' && activities.length > 0 && <div className="block frame"><div className="in"><h2>{say('Record the settlement', 'سجّل التسوية المالية')}</h2>
        <p style={{ marginBlock: '0.8rem 1.2rem' }}>{say('Do this only after the money side is agreed and settled for exactly the activities above. The client can then send the application.', 'سجّلها فقط بعد الاتفاق على الأمور المالية وتسويتها للأنشطة المذكورة أعلاه تحديداً. بعدها يستطيع العميل إرسال الطلب.')}</p>
        <ActionForm action={settle.bind(null, lang, id, scopeOf(activities))} submit={say('Record as settled', 'سجّل أنها سُوّيت')} busy="…"><AreaField name="note" label={say('Invoice or receipt number, and how it was settled', 'رقم الفاتورة أو الإيصال وطريقة التسوية')} hint={say('Do not write card or bank account numbers.', 'لا تكتب أرقام بطاقات أو حسابات بنكية.')} rows={2} maxLength={500} /></ActionForm></div></div>}
      {finance && a.status === 'ready' && <details className="sure block"><summary>{say('Undo the settlement', 'تراجع عن التسوية')}</summary><ActionForm compact action={undoSettlement.bind(null, lang, id)} submit={say('Undo', 'تراجع')} busy="…" className="btn line"><Field name="why" label={say('Reason', 'السبب')} dir="auto" maxLength={500} /></ActionForm></details>}

      {admin && sent && (requests.length > 0 || a.status === 'submitted') && <div className="block"><h2>{say('Missing items', 'النواقص')}</h2>
        <ol className="points">{[...unsentPoints, ...open, ...settled].map((q) => (
          <li key={q.id}><p dir="auto" style={{ whiteSpace: 'pre-wrap' }}><b>{q.request}</b></p>
            <p className="muted">{title(q.activityId) && <><bdi>{title(q.activityId)}</bdi>. </>}{!q.sentAt ? say('Not sent yet', 'لم تُرسل بعد') : q.settledAt ? say('Settled', 'أُغلقت') : q.repliedAt ? say('Answered', 'أجاب العميل') : say(`Waiting for the client until ${q.dueOn}`, `بانتظار العميل حتى ${q.dueOn}`)}</p>
            {q.reply && <p dir="auto" style={{ whiteSpace: 'pre-wrap' }}>{q.reply}</p>}
            {a.status === 'submitted' && !q.settledAt && <ActionForm compact action={closeRequest.bind(null, lang, id, q.id)} submit={q.sentAt ? say('This is settled', 'أغلق النقطة') : say('Delete', 'حذف')} busy="…" className="link-btn" />}
          </li>))}</ol>
        {a.status === 'submitted' && <div className="split" style={{ marginTop: '1.6rem' }}>
          <ActionForm resetOnOk action={addRequest.bind(null, lang, id)} submit={say('Add this point', 'أضف النقطة')} busy="…" className="btn line">
            <SelectField name="about" label={say('About', 'بخصوص')} empty={say('The whole application', 'الطلب كله')} options={activities.map((x) => [x.id, x.title])} />
            <AreaField name="request" label={say('What is missing?', 'ما الذي ينقص؟')} rows={3} maxLength={2000} hint={say('The client reads this. Write it in their language.', 'سيقرأ العميل هذا النص. اكتبه بلغته.')} /></ActionForm>
          {unsentPoints.length > 0 && <div className="frame"><div className="in"><h3 style={{ marginBottom: '0.8rem' }}>{say(`Points ready to send: ${unsentPoints.length}`, `نقاط جاهزة للإرسال: ${unsentPoints.length}`)}</h3><ActionForm action={sendRequests.bind(null, lang, id)} submit={say('Send to the client', 'أرسل إلى العميل')} busy="…"><Field name="dueOn" type="date" label={say('Answer needed by', 'الرد مطلوب قبل')} /></ActionForm></div></div>}
        </div>}
      </div>}

      {admin && sent && waiting > 0 && <div className="block"><h2>{say(`Files waiting for the safety check: ${waiting}`, `ملفات بانتظار فحص السلامة: ${waiting}`)}</h2>
        {scanReady() ? <ActionForm compact action={checkFiles.bind(null, lang, id)} submit={say('Check them now', 'افحصها الآن')} busy={say('Checking…', 'جارٍ الفحص…')} className="btn line" /> : <p>{say('The file checking service is not connected yet, so these files cannot be opened.', 'خدمة فحص الملفات غير متصلة بعد، لذلك لا يمكن فتح هذه الملفات.')}</p>}</div>}

      {admin && a.status === 'submitted' && <div className="block frame"><div className="in"><h2 style={{ marginBottom: '0.8rem' }}>{say('Nothing is missing', 'لا توجد نواقص')}</h2>
        <ActionForm action={markComplete.bind(null, lang, id)} submit={say('Mark as complete', 'سجّل أن الطلب مكتمل')} busy="…"><Tick name="checked">{say('I checked that every required answer and file is present and readable. This is not a judgement of quality, and not an accreditation decision.', 'تحققت من وجود كل الإجابات والملفات المطلوبة وإمكانية قراءتها. هذا ليس حكماً على الجودة ولا قراراً بالاعتماد.')}</Tick></ActionForm></div></div>}
      {admin && a.status !== 'complete' && a.status !== 'cancelled' && <details className="sure block"><summary>{say('Cancel this application', 'إلغاء هذا الطلب')}</summary><ActionForm compact action={cancelByStaff.bind(null, lang, id)} submit={say('Cancel the application', 'إلغاء الطلب')} busy="…" className="btn line"><Field name="why" label={say('Reason (the client will see it)', 'السبب (سيراه العميل)')} dir="auto" maxLength={500} /></ActionForm></details>}
    </div></section>
  );
}
