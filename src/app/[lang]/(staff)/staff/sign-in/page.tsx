import { redirect } from 'next/navigation';
import { Gate } from '@/components/AccountShell';
import { SignInForm } from '@/components/SignInForm';
import { current } from '@/lib/access';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';

export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  if (await current()) redirect(`/${lang}/staff`);
  return <Gate lang={lang} area="staff" title={say('Staff sign-in', 'دخول الموظفين')}><SignInForm area="staff" lang={lang} done={one((await searchParams).done)} /></Gate>;
}
