import { resendConfirmation } from '@/actions/account';
import { Narrow } from '@/components/AccountShell';
import { ActionForm, Field } from '@/components/ActionForm';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'تحقق من بريدك' : 'Check your email' });
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const problem = one((await searchParams).problem);
  return (
    <Narrow title={say('Check your email', 'تحقق من بريدك')} lead={problem ? undefined : say('We have sent you a message with the next step. The link in it works once and expires after 24 hours.', 'أرسلنا إليك رسالة فيها الخطوة التالية. يعمل الرابط مرة واحدة وتنتهي صلاحيته بعد 24 ساعة.')}>
      {problem && <p className="notice bad" role="alert">{say('Your details are saved, but our email could not be sent. Please ask for a new link in a few minutes.', 'حُفظت بياناتك، لكن تعذّر إرسال رسالتنا. يرجى طلب رابط جديد بعد بضع دقائق.')}</p>}
      <h2>{say('Nothing arrived?', 'لم يصلك شيء؟')}</h2>
      <p style={{ margin: '.6rem 0 1.4rem' }}>{say('Look in your junk folder first. Then enter the address you registered with to get a new link.', 'ابحث أولاً في مجلد الرسائل غير المرغوبة، ثم أدخل البريد الذي سجّلت به للحصول على رابط جديد.')}</p>
      <ActionForm action={resendConfirmation.bind(null, lang)} submit={say('Send a new link', 'أرسل رابطاً جديداً')} busy={say('Sending', 'جارٍ الإرسال')} className="btn line">
        <Field name="email" type="email" label={say('Email', 'البريد الإلكتروني')} dir="ltr" autoComplete="email" maxLength={200} />
      </ActionForm>
    </Narrow>
  );
}
