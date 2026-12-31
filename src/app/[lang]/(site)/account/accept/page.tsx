import { NewPassword } from '@/components/NewPassword';
import { one, read, type PageParams } from '@/lib/page';

export default async function Page({ params, searchParams }: PageParams) {
  return <NewPassword lang={(await read(params)).lang} token={one((await searchParams).token)} purpose="client_invite" />;
}
