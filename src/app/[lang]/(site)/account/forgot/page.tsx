import { ForgotPassword } from '@/components/ForgotPassword';
import { read, type PageParams } from '@/lib/page';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'نسيت كلمة المرور' : 'Forgotten password' });
export default async function Page({ params }: PageParams) {
  return <ForgotPassword area="account" lang={(await read(params)).lang} />;
}
