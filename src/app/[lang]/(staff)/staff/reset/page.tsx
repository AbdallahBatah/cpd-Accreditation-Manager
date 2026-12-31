import { NewPassword } from '@/components/NewPassword';
import { one, read, type PageParams } from '@/lib/page';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'كلمة مرور جديدة' : 'New password' });
export default async function Page({ params, searchParams }: PageParams) {
  return <NewPassword area="staff" lang={(await read(params)).lang} token={one((await searchParams).token)} purpose="reset_password" />;
}
