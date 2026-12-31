import Link from 'next/link';
import { askReset } from '@/actions/account';
import { Gate } from '@/components/AccountShell';
import { ActionForm, Field } from '@/components/ActionForm';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';

export function ForgotPassword({ lang, area }: { lang: Lang; area: 'account' | 'staff' }) {
  const say = words(lang);
  return (
    <Gate lang={lang} area={area} title={say('Forgotten password', 'نسيت كلمة المرور')} lead={say('Enter your email address and we will send you a link to choose a new one.', 'أدخل بريدك الإلكتروني ونرسل إليك رابطاً لاختيار كلمة مرور جديدة.')}>
      <ActionForm action={askReset.bind(null, lang)} submit={say('Send the link', 'أرسل الرابط')} busy={say('Sending', 'جارٍ الإرسال')}>
        <Field name="email" type="email" label={say('Email', 'البريد الإلكتروني')} dir="ltr" autoComplete="email" maxLength={200} />
      </ActionForm>
      <p className="after"><Link href={`/${lang}/${area}/sign-in`}>{say('Back to sign-in', 'العودة إلى تسجيل الدخول')}</Link></p>
    </Gate>
  );
}
