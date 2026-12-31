import Link from 'next/link';
import { redirect } from 'next/navigation';
import { register } from '@/actions/account';
import { Narrow } from '@/components/AccountShell';
import { RegisterForm } from '@/components/RegisterForm';
import { countryOptions } from '@/content/countries';
import { current } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'إنشاء حساب' : 'Create an account' });
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  if (await current()) redirect(`/${lang}/account`);
  return (
    <Narrow wide title={say('Create an account', 'أنشئ حساباً')} lead={<>{say('An account lets you prepare applications and follow them. It does not make you accredited.', 'يتيح لك الحساب تجهيز الطلبات ومتابعتها، ولا يعني حصولك على الاعتماد.')} <Link href={`/${lang}/account/sign-in`}>{say('I already have an account', 'لدي حساب بالفعل')}</Link></>}>
      <RegisterForm lang={lang} action={register.bind(null, lang)} countries={countryOptions(lang)} />
    </Narrow>
  );
}
