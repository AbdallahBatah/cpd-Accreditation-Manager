'use client';

import { useState } from 'react';
import { words, type FormState } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { ActionForm, Field, SelectField } from './ActionForm';

export function InviteClientForm({ lang, action, countries }: { lang: Lang; action: (s: FormState, d: FormData) => Promise<FormState>; countries: [string, string][] }) {
  const say = words(lang); const [kind, setKind] = useState('organisation'); const company = kind === 'organisation'; const optional = say('(optional)', '(اختياري)');
  return (
    <ActionForm lang={lang} action={action} submit={say('Make invitation link', 'أنشئ رابط الدعوة')} busy={say('Working', 'جارٍ الإنشاء')} resetOnOk>
      <fieldset className="inline"><legend>{say('Who is the account for?', 'لمن هذا الحساب؟')}</legend>{([['organisation', say('An organisation', 'مؤسسة')], ['individual', say('An individual', 'فرد')]] as const).map(([v, l]) => (
        <label key={v} className="check"><input type="radio" name="kind" value={v} checked={kind === v} onChange={() => setKind(v)} /><span>{l}</span></label>))}</fieldset>
      {company && <div className="pair"><Field name="legalName" label={say('Registered legal name', 'الاسم القانوني المسجل')} maxLength={200} dir="auto" autoComplete="off" /><Field name="registrationNumber" label={say('Registration number', 'رقم التسجيل')} optional={optional} maxLength={60} dir="ltr" autoComplete="off" /></div>}
      <div className="pair"><Field name="name" label={say('Full name of the person', 'الاسم الكامل للشخص')} maxLength={120} dir="auto" autoComplete="off" /><Field name="email" type="email" label={say('Email', 'البريد الإلكتروني')} maxLength={200} dir="ltr" autoComplete="off" /></div>
      <div className="pair"><SelectField name="country" label={say('Country', 'البلد')} options={countries} empty={say('Choose a country', 'اختر البلد')} />
        <SelectField name="language" label={say('Language of the invitation', 'لغة الدعوة')} options={[['en', 'English'], ['ar', 'العربية']]} defaultValue={lang} /></div>
      <Field name="referral" label={say('Referral code', 'كود الإحالة')} optional={optional} hint={say('If another company sent them to you', 'إذا أرسلته إليكم شركة أخرى')} maxLength={20} dir="ltr" autoComplete="off" />
      {company && <Field name="jobTitle" label={say('Role in the organisation', 'الصفة في المؤسسة')} optional={optional} maxLength={120} dir="auto" autoComplete="off" />}
    </ActionForm>
  );
}
