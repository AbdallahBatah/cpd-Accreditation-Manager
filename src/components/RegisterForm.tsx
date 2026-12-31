'use client';

import Link from 'next/link';
import { useState } from 'react';
import { words, type FormState } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { ActionForm, Field, PasswordField, SelectField, Tick } from './ActionForm';

export function RegisterForm({ lang, action, countries, referral = '' }: { lang: Lang; referral?: string; action: (s: FormState, d: FormData) => Promise<FormState>; countries: [string, string][] }) {
  const say = words(lang);
  const [kind, setKind] = useState('organisation');
  const [noNumber, setNoNumber] = useState(false);
  const [noLinkedin, setNoLinkedin] = useState(false);
  const company = kind === 'organisation';
  const optional = say('(optional)', '(اختياري)');
  return (
    <ActionForm action={action} submit={say('Create account', 'أنشئ الحساب')} busy={say('Creating your account', 'جارٍ إنشاء الحساب')}>
      <fieldset><legend>{say('Who is the account for?', 'لمن هذا الحساب؟')}</legend>
        <div className="choices">
          {([['organisation', say('An organisation', 'مؤسسة'), say('A training provider, company, college, association or event organiser', 'جهة تدريب أو شركة أو كلية أو جمعية أو منظم فعاليات')], ['individual', say('Myself', 'لنفسي'), say('You run the activity in your own name', 'تقدّم النشاط باسمك الشخصي')]] as const).map(([v, title, text]) => (
            <label key={v} className="choice"><input type="radio" name="kind" value={v} checked={kind === v} onChange={() => setKind(v)} /><span><b>{title}</b><br />{text}</span></label>
          ))}
        </div>
      </fieldset>

      {company && <fieldset key="org"><legend className="big">{say('The organisation', 'المؤسسة')}</legend>
        <Field name="legalName" label={say('Registered legal name', 'الاسم القانوني المسجل')} autoComplete="organization" maxLength={200} dir="auto" />
        {!noNumber
          ? <Field name="registrationNumber" label={say('Registration number', 'رقم التسجيل')} hint={say('From the company, charity or business register in your country', 'من سجل الشركات أو الجمعيات أو الأعمال في بلدك')} maxLength={60} dir="ltr" autoComplete="off" />
          : <Field name="registrationException" label={say('Why is there no number?', 'لماذا لا يوجد رقم؟')} maxLength={500} dir="auto" autoComplete="off" />}
        <Tick name="noNumber" onChange={setNoNumber}>{say('The organisation has no registration number', 'لا يوجد رقم تسجيل للمؤسسة')}</Tick>
        <div className="gap" />
        <SelectField name="country" label={say('Country of registration', 'بلد التسجيل')} options={countries} empty={say('Choose a country', 'اختر البلد')} autoComplete="country" />
        <Field name="website" label={say('Website', 'الموقع الإلكتروني')} optional={optional} inputMode="url" dir="ltr" autoComplete="url" maxLength={300} />
      </fieldset>}

      <fieldset key="you"><legend className="big">{company ? say('You', 'بياناتك') : say('Your details', 'بياناتك')}</legend>
        <Field name="name" label={say('Full legal name', 'الاسم القانوني الكامل')} autoComplete="name" maxLength={120} dir="auto" />
        {company && <Field name="jobTitle" label={say('Your role in the organisation', 'صفتك في المؤسسة')} autoComplete="organization-title" maxLength={120} dir="auto" />}
        {!company && <>
          <SelectField name="country" label={say('Country', 'البلد')} options={countries} empty={say('Choose a country', 'اختر البلد')} autoComplete="country" />
          {!noLinkedin
            ? <Field name="linkedin" label={say('LinkedIn profile', 'حساب LinkedIn')} hint="linkedin.com/in/your-name" inputMode="url" dir="ltr" autoComplete="off" maxLength={300} />
            : <Field name="linkedinException" label={say('Why is there no LinkedIn profile?', 'لماذا لا يوجد حساب LinkedIn؟')} hint={say('We will review this and may ask for another way to recognise you.', 'سنراجع ذلك، وقد نطلب طريقة أخرى للتعرف عليك.')} maxLength={500} dir="auto" autoComplete="off" />}
          <Tick name="noLinkedin" onChange={setNoLinkedin}>{say('I do not have a LinkedIn profile', 'ليس لدي حساب LinkedIn')}</Tick>
          <div className="gap" />
          <Field name="instagram" label={say('Instagram profile', 'حساب Instagram')} optional={optional} inputMode="url" dir="ltr" autoComplete="off" maxLength={300} />
        </>}
        <Field name="email" type="email" label={company ? say('Work email', 'بريد العمل الإلكتروني') : say('Email', 'البريد الإلكتروني')} hint={say('We will send a link here to confirm it is yours.', 'سنرسل إليه رابطاً للتأكد من أنه لك.')} dir="ltr" autoComplete="email" maxLength={200} />
        <Field name="referral" label={say('Referral code', 'كود الإحالة')} optional={optional} defaultValue={referral} maxLength={20} dir="ltr" autoComplete="off" />
        <PasswordField lang={lang} fresh label={say('Password', 'كلمة المرور')} hint={say('At least 12 characters. A few unrelated words work well.', '12 حرفاً على الأقل. بضع كلمات غير مترابطة خيار جيد.')} />
      </fieldset>

      <div className="agree">
        {company && <Tick name="authority">{say('I am allowed to act for this organisation.', 'أنا مخوّل بتمثيل هذه المؤسسة.')}</Tick>}
        <Tick name="terms">{say('I accept the ', 'أوافق على ')}<Link href={`/${lang}/terms`} target="_blank">{say('terms of use', 'شروط الاستخدام')}</Link>{say(' and have read the ', ' واطلعت على ')}<Link href={`/${lang}/privacy`} target="_blank">{say('privacy notice', 'إشعار الخصوصية')}</Link>.</Tick>
        <Tick name="marketing">{say('Send me news about International CPD by email. You can say no and still open an account.', 'أرسلوا لي أخبار International CPD بالبريد. يمكنك عدم الموافقة وفتح الحساب رغم ذلك.')}</Tick>
      </div>
      <div className="trap" aria-hidden="true"><label htmlFor="fax">Fax</label><input id="fax" name="fax" tabIndex={-1} autoComplete="off" /></div>
    </ActionForm>
  );
}
