'use client';

import { useState } from 'react';
import { words, type FormState } from '@/lib/form';
import type { CertificateExtras } from '@/db/schema';
import type { Lang } from '@/lib/i18n';
import { ActionForm, AreaField, Field, FieldError, SelectField, Tick } from './ActionForm';

export type Choice = { id: string; label: string; hours: string | null; providerId: string };
type Pen = { id: string; providerId: string; name: string; role: string | null };
export function IssueForm({ lang, action, courses, chosen, day, formKey, pens, last, signaturesAt, designs, design, mail }: { designs: { id: string; name: string; providerId: string | null; picture?: string }[]; design?: string | null; mail: boolean; signaturesAt: string; pens: Pen[]; last?: CertificateExtras | null; lang: Lang; action: (s: FormState, d: FormData) => Promise<FormState>; courses: Choice[]; chosen?: string; day: string; formKey: string }) {
  const say = words(lang); const [id, setId] = useState(courses.some((c) => c.id === chosen) ? chosen! : courses.length === 1 ? courses[0].id : ''); const course = courses.find((c) => c.id === id);
  const mine = pens.filter((s) => s.providerId === course?.providerId); const optional = say('(optional)', '(اختياري)');
  return (
    <ActionForm lang={lang} action={action} submit={say('Issue certificates', 'إصدار الشهادات')} busy={say('Issuing', 'جارٍ الإصدار')}>
      <input type="hidden" name="key" value={formKey} />
      <div onChange={(e) => { const t = e.target as unknown as HTMLSelectElement; if (t.name === 'recordId') setId(t.value); }}>
        <SelectField name="recordId" label={say('Course', 'الدورة')} options={courses.map((c) => [c.id, c.label])} empty={say('Choose a course', 'اختر الدورة')} defaultValue={id} /></div>
      <div className="pair"><Field name="startedOn" type="date" label={say('Date the training started', 'تاريخ بدء التدريب')} max={day} /><Field name="completedOn" type="date" label={say('Date the training finished', 'تاريخ انتهاء التدريب')} max={day} defaultValue={day} /></div>
      <div className="pair"><Field name="days" label={say('Training days', 'عدد أيام التدريب')} optional={optional} hint={say('Shown on the certificate if you fill it in', 'يظهر على الشهادة إذا كتبته')} inputMode="numeric" maxLength={4} dir="ltr" autoComplete="off" />
        {course && !course.hours ? <p className="muted">{say('This course has no approved CPD hours, so certificates will not show any.', 'لا توجد ساعات CPD معتمدة لهذه الدورة، فلن تظهر ساعات في الشهادات.')}</p>
          : <Field key={id} name="hours" label={say('CPD hours', 'ساعات CPD')} hint={course?.hours ? say(`Up to ${course.hours}`, `حتى ${course.hours}`) : undefined} defaultValue={course?.hours ?? ''} inputMode="decimal" maxLength={10} dir="ltr" autoComplete="off" />}</div>
      <AreaField name="names" label={say('Names', 'الأسماء')} rows={6} hint={say('One name on each line, spelled as it should appear on the certificate. To add the learner’s email, write it after the name and a comma.', 'كل اسم في سطر، كما تريد أن يظهر في الشهادة. ولإضافة بريد المتدرب اكتبه بعد الاسم وفاصلة.')} />
      <div className="field"><label htmlFor="file">{say('Or upload a list', 'أو ارفع قائمة')}</label>
        <span className="hint" id="file-h">{say('Excel (.xlsx) or CSV with a column called name, a column called email if you have it, and a column called hours if they differ. ', 'ملف Excel (بامتداد xlsx) أو CSV فيه عمود «الاسم»، وعمود «البريد» إن وُجد، وعمود «الساعات» إذا كانت مختلفة. ')}<a href="/certificate-names.csv" download>{say('Download an empty list', 'تنزيل قائمة فارغة')}</a></span>
        <input id="file" name="file" type="file" accept=".xlsx,.xlsm,.csv" aria-describedby="file-h" /><FieldError name="file" /></div>
      {mail && <Tick name="send" defaultChecked>{say('Email each certificate to its learner, where there is an email address', 'إرسال كل شهادة إلى بريد المتدرب، إذا كان بريده موجوداً')}</Tick>}
      <fieldset className="designs"><legend>{say('Design', 'التصميم')}</legend><div>{designs.filter((x) => !x.providerId || x.providerId === course?.providerId).map((x) => <label key={x.id}><input type="radio" name="template" value={x.id} defaultChecked={x.id === (design && designs.some((k) => k.id === design) ? design : 'classic')} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {x.picture ? <img src={x.picture} alt="" width={240} height={170} loading="lazy" /> : <span className="blank" aria-hidden="true">HTML</span>}<b>{x.name}</b></label>)}</div><FieldError name="template" /></fieldset>
      <details className="extras" open={!!last}>
        <summary>{say('Add to the certificate (optional)', 'إضافات على الشهادة (اختياري)')}</summary>
        <p className="muted">{last ? say('Filled in from your last certificates, except the trainers. Change or clear anything.', 'عبأناها من آخر شهاداتك، ما عدا المدربين. غيّر ما تريد أو احذفه.') : say('Fill in only what you want to appear. The same additions go on every certificate in this list.', 'املأ ما تريد ظهوره فقط. تظهر الإضافات نفسها على كل شهادات هذه القائمة.')}</p>
        <AreaField name="trainers" label={say('Trainers', 'المدربون')} rows={3} hint={say('One name on each line, up to 6.', 'كل اسم في سطر، حتى 6 أسماء.')} />
        <fieldset className="field"><legend>{say('Signatures', 'التواقيع')}</legend>
          {mine.length ? <><span className="hint">{say('Choose up to 3.', 'اختر حتى 3.')}</span>{mine.map((s) => <Tick key={s.id} name="signers" value={s.id} defaultChecked={last?.signers?.some((x) => x.id === s.id)}><bdi>{s.name}</bdi>{s.role && <span className="muted"> <bdi>{s.role}</bdi></span>}</Tick>)}</>
            : <p>{course ? <>{say('No signatures saved yet. ', 'لا توجد تواقيع محفوظة بعد. ')}<a href={signaturesAt.replace('{id}', course.providerId)} target="_blank">{say('Add one, then refresh this page', 'أضف توقيعاً، ثم حدّث هذه الصفحة')}</a></> : say('Choose a course first.', 'اختر الدورة أولاً.')}</p>}
          <FieldError name="signers" /></fieldset>
        <Field name="partner" label={say('Joint certificate with', 'شهادة مشتركة مع')} optional={optional} hint={say('Another organisation that ran the training with you.', 'جهة أخرى قدّمت التدريب معك.')} defaultValue={last?.partner} maxLength={120} dir="auto" autoComplete="off" />
        <AreaField name="statement" label={say('A sentence of your own', 'جملة من عندك')} optional={optional} rows={2} maxLength={240} defaultValue={last?.statement} />
        <fieldset className="field"><legend>{say('Other information', 'معلومات أخرى')}</legend><span className="hint">{say('Up to three. For example: Place, Amman.', 'حتى ثلاث معلومات. مثلاً: المكان، عمّان.')}</span>
          {[1, 2, 3].map((n) => <div className="pair" key={n}><Field name={`label${n}`} label={say(`Heading ${n}`, `العنوان ${n}`)} defaultValue={last?.details?.[n - 1]?.[0]} maxLength={30} dir="auto" autoComplete="off" /><Field name={`value${n}`} label={say(`Information ${n}`, `المعلومة ${n}`)} defaultValue={last?.details?.[n - 1]?.[1]} maxLength={45} dir="auto" autoComplete="off" /></div>)}</fieldset>
      </details>
      <p><button type="submit" className="btn line" formAction={`/api/certificates/preview?lang=${lang}`} formMethod="post" formEncType="multipart/form-data" formTarget="_blank" data-direct>{say('Preview the certificate', 'معاينة الشهادة')}</button></p>
    </ActionForm>
  );
}
