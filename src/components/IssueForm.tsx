'use client';

import { useState } from 'react';
import { words, type FormState } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { ActionForm, AreaField, Field, FieldError, SelectField } from './ActionForm';

export type Choice = { id: string; label: string; hours: string | null };
export function IssueForm({ lang, action, courses, chosen, day, formKey }: { lang: Lang; action: (s: FormState, d: FormData) => Promise<FormState>; courses: Choice[]; chosen?: string; day: string; formKey: string }) {
  const say = words(lang); const [id, setId] = useState(courses.some((c) => c.id === chosen) ? chosen! : courses.length === 1 ? courses[0].id : ''); const course = courses.find((c) => c.id === id);
  return (
    <ActionForm lang={lang} action={action} submit={say('Issue certificates', 'إصدار الشهادات')} busy={say('Issuing', 'جارٍ الإصدار')}>
      <input type="hidden" name="key" value={formKey} />
      <div onChange={(e) => { const t = e.target as unknown as HTMLSelectElement; if (t.name === 'recordId') setId(t.value); }}>
        <SelectField name="recordId" label={say('Course', 'الدورة')} options={courses.map((c) => [c.id, c.label])} empty={say('Choose a course', 'اختر الدورة')} defaultValue={id} /></div>
      <div className="pair"><Field name="completedOn" type="date" label={say('Date the training finished', 'تاريخ انتهاء التدريب')} max={day} defaultValue={day} />
        {course && !course.hours ? <p className="muted">{say('This course has no approved CPD hours, so certificates will not show any.', 'لا توجد ساعات CPD معتمدة لهذه الدورة، فلن تظهر ساعات في الشهادات.')}</p>
          : <Field key={id} name="hours" label={say('CPD hours', 'ساعات CPD')} hint={course?.hours ? say(`Up to ${course.hours}`, `حتى ${course.hours}`) : undefined} defaultValue={course?.hours ?? ''} inputMode="decimal" maxLength={10} dir="ltr" autoComplete="off" />}</div>
      <AreaField name="names" label={say('Names', 'الأسماء')} rows={6} hint={say('One name on each line, spelled as it should appear on the certificate.', 'كل اسم في سطر، كما تريد أن يظهر في الشهادة.')} />
      <div className="field"><label htmlFor="file">{say('Or upload a list', 'أو ارفع قائمة')}</label>
        <span className="hint" id="file-h">{say('Excel (.xlsx) or CSV with a column called name, and a column called hours if they differ. ', 'ملف Excel (بامتداد xlsx) أو CSV فيه عمود «الاسم»، وعمود «الساعات» إذا كانت مختلفة. ')}<a href="/certificate-names.csv" download>{say('Download an empty list', 'تنزيل قائمة فارغة')}</a></span>
        <input id="file" name="file" type="file" accept=".xlsx,.xlsm,.csv" aria-describedby="file-h" /><FieldError name="file" /></div>
    </ActionForm>
  );
}
