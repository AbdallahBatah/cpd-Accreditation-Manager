import Link from 'next/link';
import { signIn } from '@/actions/account';
import { ActionForm, Field, PasswordField } from '@/components/ActionForm';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';

export function SignInForm({ lang, done, area = 'account' }: { lang: Lang; done: string; area?: 'account' | 'staff' }) {
  const say = words(lang);
  const notes: Record<string, string> = {
    confirmed: say('Your email is confirmed. You can sign in now.', 'تم تأكيد بريدك. يمكنك تسجيل الدخول الآن.'),
    password: say('Your new password is saved. Sign in with it.', 'حُفظت كلمة مرورك الجديدة. سجّل الدخول بها.'),
    out: say('You have signed out.', 'سجّلت الخروج.'),
    'two-step': say('Your phone is connected. Sign in again to use it.', 'تم ربط هاتفك. سجّل الدخول مرة أخرى لاستخدامه.'),
    again: say('The second step ran out of time or tries. Please start again.', 'انتهى وقت الخطوة الثانية أو عدد محاولاتها. يرجى البدء من جديد.'),
  };
  return (
    <>
      {notes[done] && <p className="notice good" role="status">{notes[done]}</p>}
      <ActionForm action={signIn.bind(null, lang)} submit={say('Sign in', 'تسجيل الدخول')} busy={say('Signing in', 'جارٍ الدخول')}>
        <Field name="email" type="email" label={say('Email', 'البريد الإلكتروني')} dir="ltr" autoComplete="username" maxLength={200} />
        <PasswordField lang={lang} label={say('Password', 'كلمة المرور')} />
      </ActionForm>
      <p className="after"><Link href={`/${lang}/${area}/forgot`}>{say('I forgot my password', 'نسيت كلمة المرور')}</Link></p>
    </>
  );
}
