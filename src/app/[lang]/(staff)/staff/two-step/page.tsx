import { redirect } from 'next/navigation';
import { secondStep } from '@/actions/staff';
import { Gate } from '@/components/AccountShell';
import { ActionForm, Field } from '@/components/ActionForm';
import { current } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';

export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  if (await current()) redirect(`/${lang}/staff`);
  return (
    <Gate lang={lang} area="staff" title={say('Enter your code', 'أدخل الرمز')} lead={say('Open the authenticator app on your phone. If you do not have your phone, enter one of your backup codes.', 'افتح تطبيق المصادقة على هاتفك. وإذا لم يكن هاتفك معك، فأدخل أحد رموز الاسترداد.')}>
      <ActionForm action={secondStep.bind(null, lang)} submit={say('Continue', 'متابعة')} busy={say('Checking', 'جارٍ التحقق')}>
        <Field name="code" label={say('Code', 'الرمز')} autoComplete="one-time-code" autoFocus dir="ltr" maxLength={20} autoCapitalize="none" spellCheck={false} />
      </ActionForm>
    </Gate>
  );
}
