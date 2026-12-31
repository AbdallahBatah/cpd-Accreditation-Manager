import { redirect } from 'next/navigation';
import { beginTwoStep, finishTwoStep } from '@/actions/staff';
import { Narrow } from '@/components/AccountShell';
import { TwoStepSetUp } from '@/components/TwoStepSetUp';
import { current } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';

export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const me = await current();
  if (!me) redirect(`/${lang}/staff/sign-in`);
  if (me.user.kind !== 'staff' || me.user.twoFactorEnabled) redirect(`/${lang}/staff`);
  return <Narrow wide title={say('Connect your phone', 'اربط هاتفك')} lead={say('Staff sign in with a password and a code from their phone. You set this up once.', 'يدخل الموظفون بكلمة مرور ورمز من الهاتف. تُعدّ ذلك مرة واحدة فقط.')}><TwoStepSetUp lang={lang} begin={beginTwoStep.bind(null, lang)} finish={finishTwoStep.bind(null, lang)} /></Narrow>;
}
