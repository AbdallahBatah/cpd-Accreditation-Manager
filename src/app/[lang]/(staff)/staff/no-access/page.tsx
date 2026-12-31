import { Narrow } from '@/components/AccountShell';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';

export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  await requireStaff(lang);
  return <Narrow title={say('Your role does not include this page', 'دورك لا يشمل هذه الصفحة')} lead={say('Ask a system manager if you need it for your work.', 'تواصل مع مدير النظام إذا كنت تحتاجها في عملك.')} />;
}
