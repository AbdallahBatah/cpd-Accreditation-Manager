import { askReset } from '@/actions/account';
import { Narrow } from '@/components/AccountShell';
import { ActionForm, Field } from '@/components/ActionForm';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'نسيت كلمة المرور' : 'Forgotten password' });
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  return (
    <Narrow title={say('Forgotten password', 'نسيت كلمة المرور')} lead={say('Enter your email address and we will send you a link to choose a new one.', 'أدخل بريدك الإلكتروني ونرسل إليك رابطاً لاختيار كلمة مرور جديدة.')}>
      <ActionForm action={askReset.bind(null, lang)} submit={say('Send the link', 'أرسل الرابط')} busy={say('Sending', 'جارٍ الإرسال')}>
        <Field name="email" type="email" label={say('Email', 'البريد الإلكتروني')} dir="ltr" autoComplete="email" maxLength={200} />
      </ActionForm>
    </Narrow>
  );
}
