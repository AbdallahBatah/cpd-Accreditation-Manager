import { redirect } from 'next/navigation';
import { requireStaff } from '@/lib/access';
import { read, type PageParams } from '@/lib/page';
import { staffPages } from '@/lib/staff-pages';

export default async function Page({ params }: PageParams) {
  const { lang } = await read(params);
  const { roles } = await requireStaff(lang);
  const first = staffPages.find((p) => p.roles.some((r) => roles.includes(r)));
  redirect(`/${lang}/staff${first?.href ?? '/no-access'}`);
}
