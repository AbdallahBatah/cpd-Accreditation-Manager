import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Gate } from '@/components/AccountShell';
import { SignInForm } from '@/components/SignInForm';
import { current } from '@/lib/access';
import { accountsMode } from '@/lib/accounts';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'تسجيل الدخول' : 'Sign in' });
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  if (await current()) redirect(`/${lang}/account`);
  return (
    <Gate lang={lang} area="account" title={say('Sign in', 'تسجيل الدخول')}>
      <SignInForm lang={lang} done={one((await searchParams).done)} />
      {(await accountsMode()) !== 'open' ? <p className="after">{say('Accounts are by invitation. To ask for one, ', 'الحسابات بالدعوة فقط. لطلب حساب، ')}<Link href={`/${lang}/contact?type=quotation`}>{say('write to us', 'راسلنا')}</Link>.</p> : <>
      <p className="after">{say('No account yet? ', 'ليس لديك حساب؟ ')}<Link href={`/${lang}/account/register`}>{say('Create one', 'أنشئ حساباً')}</Link></p>
      <p className="after"><Link href={`/${lang}/account/check-email`}>{say('I need a new confirmation link', 'أحتاج إلى رابط تأكيد جديد')}</Link></p></>}
    </Gate>
  );
}
