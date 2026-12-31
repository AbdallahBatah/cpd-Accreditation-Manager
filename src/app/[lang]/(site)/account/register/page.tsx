import Link from 'next/link';
import { redirect } from 'next/navigation';
import { register } from '@/actions/account';
import { Narrow } from '@/components/AccountShell';
import { RegisterForm } from '@/components/RegisterForm';
import { countryOptions } from '@/content/countries';
import { current } from '@/lib/access';
import { accountsMode } from '@/lib/accounts';
import { words } from '@/lib/form';
import { cleanCode } from '@/lib/referrals';
import { one, read, type PageParams } from '@/lib/page';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'إنشاء حساب' : 'Create an account' });
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const code = cleanCode(one((await searchParams).ref));
  if (await current()) redirect(`/${lang}/account`);
  if ((await accountsMode()) !== 'open') return (
    <Narrow title={say('Accounts are by invitation', 'الحسابات بالدعوة فقط')} lead={say('Tell us about your activities. We will send you a link to open your account.', 'أخبرنا عن أنشطتك، وسنرسل لك رابطاً لفتح حسابك.')}>
      <div className="actions"><Link className="btn" href={`/${lang}/contact?type=quotation${code ? `&ref=${code}` : ''}`}>{say('Contact us', 'تواصل معنا')}</Link><Link className="btn line" href={`/${lang}/account/sign-in`}>{say('Sign in', 'تسجيل الدخول')}</Link></div>
    </Narrow>
  );
  return (
    <Narrow wide title={say('Create an account', 'أنشئ حساباً')} lead={<>{say('An account lets you prepare applications and follow them. It does not make you accredited.', 'يتيح لك الحساب تجهيز الطلبات ومتابعتها، ولا يعني حصولك على الاعتماد.')} <Link href={`/${lang}/account/sign-in`}>{say('I already have an account', 'لدي حساب بالفعل')}</Link></>}>
      <RegisterForm lang={lang} referral={code} action={register.bind(null, lang)} countries={countryOptions(lang)} />
    </Narrow>
  );
}
