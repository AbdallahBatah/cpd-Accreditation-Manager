import Link from 'next/link';
import { notFound } from 'next/navigation';
import { removeFile, saveActivity, saveReason } from '@/actions/applications';
import { ActionForm, AreaField, Field, SaveForm, SelectField } from '@/components/ActionForm';
import { ActivityAnswers, categoryName, FileLine, Meter } from '@/components/ApplicationParts';
import { Upload } from '@/components/Upload';
import { clientApplication, editable, mayEdit, maySeeEvidence, progress } from '@/lib/applications';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';

type P = PageParams<{ id: string; activityId: string }>;
export const generateMetadata = async ({ params }: P) => ({ title: (await read(params)).ar ? 'بيانات النشاط' : 'Activity details' });
export default async function Page({ params, searchParams }: P) {
  const { lang } = await read(params); const say = words(lang); const { id, activityId } = await params;
  const { me, application: a, activities, files } = await clientApplication(lang, id);
  const x = activities.find((v) => v.id === activityId);
  if (!x || !maySeeEvidence(me.membership.role)) notFound();
  const p = progress(x, files); const query = await searchParams;
  const change = editable(a.status) && mayEdit(me.membership.role);
  return (
    <section className="band sheet"><div className="wrap">
      <p className="back"><Link href={`/${lang}/account/applications/${id}`}>{say(`Application ${a.number}`, `الطلب ${a.number}`)}</Link></p>
      <h1><bdi>{x.title}</bdi></h1>
      <p className="muted">{categoryName(x.category, lang)}</p>
      <Meter done={p.done} total={p.total} lang={lang} />
      {!change ? <div className="block"><ActivityAnswers activity={x} form={p.form} files={files} lang={lang} /></div> : <>
        <div className="block narrow-form">
          <h2>{say('Details', 'البيانات')}</h2>
          <p style={{ marginBottom: '1.4rem' }}>{say('Your answers are saved as you type. You can leave and come back.', 'تُحفظ إجاباتك أثناء الكتابة. يمكنك المغادرة والعودة لاحقاً.')}</p>
          <SaveForm action={saveActivity.bind(null, lang, id, activityId)} text={{ save: say('Save now', 'احفظ الآن'), saving: say('Saving…', 'جارٍ الحفظ…'), saved: say('Everything is saved.', 'كل شيء محفوظ.'), waiting: say('Not saved yet…', 'لم يُحفظ بعد…') }}>
            <Field name="title" label={say('Title of the activity', 'عنوان النشاط')} defaultValue={x.title} dir="auto" maxLength={200} />
            {p.form.questions.map((q) => {
              const common = { name: q.key, label: q.label[lang], hint: q.hint?.[lang], optional: q.optional ? say('(optional)', '(اختياري)') : undefined };
              const v = x.answers[q.key] ?? '';
              if (q.kind === 'area') return <AreaField key={q.key} {...common} defaultValue={v} rows={4} maxLength={4000} />;
              if (q.kind === 'choice') return <SelectField key={q.key} name={q.key} label={q.label[lang]} empty={say('Choose', 'اختر')} options={(q.options ?? []).map((o) => [o.value, o.label[lang]])} defaultValue={v} />;
              if (q.kind === 'date') return <Field key={q.key} {...common} type="date" defaultValue={v} />;
              return <Field key={q.key} {...common} defaultValue={v} dir="auto" maxLength={300} inputMode={q.kind === 'hours' ? 'decimal' : undefined} />;
            })}
          </SaveForm>
        </div>
        <div className="block">
          <h2>{say('Evidence', 'الأدلة')}</h2>
          <p>{say('PDF, Word, Excel, PowerPoint, JPG or PNG, up to 10 MB each. Send only what belongs to this activity, and cover personal details of learners.', 'ملفات PDF أو Word أو Excel أو PowerPoint أو JPG أو PNG، حتى 10 ميغابايت للملف. أرسل ما يخص هذا النشاط فقط، وأخفِ البيانات الشخصية للمتعلمين.')}</p>
          <ul className="evidence">{p.form.evidence.map((e) => {
            const mine = files.filter((f) => f.activityId === x.id && f.item === e.key && !f.removedAt); const reason = x.reasons[e.key];
            return (
              <li key={e.key} id={e.key} className={p.evidence.includes(e.key) ? undefined : 'done'}>
                <h3>{e.label[lang]}{!p.evidence.includes(e.key) && <span className="sr"> {say('(done)', '(تم)')}</span>}</h3>
                <div>
                  {mine.length > 0 && <ul className="files">{mine.map((f) => <li key={f.id}><FileLine file={f} lang={lang} /><ActionForm compact action={removeFile.bind(null, lang, id, f.id)} submit={say('Remove', 'حذف')} busy="…" className="link-btn" /></li>)}</ul>}
                  <Upload lang={lang} activity={x.id} item={e.key} label={mine.length ? say('Add another file', 'أضف ملفاً آخر') : say('Choose a file', 'اختر ملفاً')} about={e.label[lang]} before={one(query.item) === e.key ? one(query.upload) : undefined} />
                  <details className="sure" open={!!reason || undefined}><summary>{reason ? say('Why there is no file', 'سبب عدم وجود ملف') : say('I do not have this', 'لا يتوفر لدي')}</summary>
                    <ActionForm compact action={saveReason.bind(null, lang, id, activityId, e.key)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><AreaField name={`reason-${e.key}`} label={say('Explain why it does not apply, or what you have instead', 'اشرح لماذا لا ينطبق عليك، أو ما البديل لديك')} defaultValue={reason ?? ''} rows={2} maxLength={1000} /></ActionForm></details>
                </div>
              </li>);
          })}</ul>
          <p style={{ marginTop: '2rem' }}><Link className="btn" href={`/${lang}/account/applications/${id}`}>{say('Back to the application', 'العودة إلى الطلب')}</Link></p>
        </div>
      </>}
    </div></section>
  );
}
