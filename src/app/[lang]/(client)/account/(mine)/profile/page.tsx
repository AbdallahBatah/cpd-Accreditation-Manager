import Link from 'next/link';
import { saveProfile } from '@/actions/account';
import { ActionForm, Field, SelectField } from '@/components/ActionForm';
import { Rows } from '@/components/ui';
import { countryName } from '@/content/countries';
import { requireClient } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'بياناتي' : 'My details' });
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { user, organisation: o, membership: m } = await requireClient(lang);
  const company = o.kind === 'organisation';
  const optional = say('(optional)', '(اختياري)');
  return (
    <section className="band sheet"><div className="wrap split lean">
      <div className="stack">
        <h1 className="acct-title">{say('Your details', 'بياناتك')}</h1>
        <Rows tight rows={[
          [company ? say('Registered legal name', 'الاسم القانوني المسجل') : say('Full legal name', 'الاسم القانوني الكامل'), <bdi key="n">{o.legalName}</bdi>],
          [say('Country', 'البلد'), countryName(o.country, lang)],
          ...(company ? [[say('Registration number', 'رقم التسجيل'), <bdi key="r">{o.registrationNumber ?? say('None given', 'غير مذكور')}</bdi>] as [React.ReactNode, React.ReactNode]] : []),
          [say('Sign-in email', 'بريد الدخول'), <bdi key="e">{user.email}</bdi>],
        ]} />
        <p>{say('These identify you on applications and certificates, so we check changes to them. ', 'تُعرّف هذه البيانات بك في الطلبات والشهادات، لذلك نتحقق من أي تغيير فيها. ')}<Link href={`/${lang}/contact?type=question`}>{say('Ask us to correct them', 'اطلب منا تصحيحها')}</Link></p>
      </div>
      <div>
        {m.role !== 'owner' ? <p>{say('Only the account owner can change these details.', 'لا يمكن تغيير هذه البيانات إلا لصاحب الحساب.')}</p> : (
          <ActionForm action={saveProfile.bind(null, lang)} submit={say('Save', 'حفظ')} busy={say('Saving', 'جارٍ الحفظ')}>
            {company && <Field name="jobTitle" label={say('Your role in the organisation', 'صفتك في المؤسسة')} defaultValue={m.jobTitle ?? ''} maxLength={120} dir="auto" autoComplete="organization-title" />}
            <Field name="address" label={say('Postal address', 'العنوان البريدي')} optional={optional} defaultValue={o.address ?? ''} maxLength={400} dir="auto" autoComplete="street-address" />
            <Field name="phone" type="tel" label={say('Phone', 'الهاتف')} optional={optional} hint={say('With the country code, for example +44', 'مع رمز البلد، مثل +44')} defaultValue={o.phone ?? ''} maxLength={40} dir="ltr" autoComplete="tel" />
            {company ? <Field name="website" label={say('Website', 'الموقع الإلكتروني')} optional={optional} defaultValue={o.website ?? ''} inputMode="url" dir="ltr" maxLength={300} autoComplete="url" /> : <>
              <Field name="linkedin" label={say('LinkedIn profile', 'حساب LinkedIn')} defaultValue={o.linkedin ?? ''} inputMode="url" dir="ltr" maxLength={300} autoComplete="off" />
              <Field name="instagram" label={say('Instagram profile', 'حساب Instagram')} optional={optional} defaultValue={o.instagram ?? ''} inputMode="url" dir="ltr" maxLength={300} autoComplete="off" />
            </>}
            <SelectField name="language" label={say('Language for our emails', 'لغة رسائلنا إليك')} options={[['en', 'English'], ['ar', 'العربية']]} defaultValue={user.language} />
          </ActionForm>
        )}
      </div>
    </div></section>
  );
}
