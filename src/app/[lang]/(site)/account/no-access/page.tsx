import Link from 'next/link';
import { signOut } from '@/actions/account';
import { Narrow } from '@/components/AccountShell';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';

export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  return (
    <Narrow title={say('You no longer have access', 'لم يعد لديك وصول')} lead={say('Your sign-in works, but it is not linked to an organisation. Ask the account owner to invite you again.', 'دخولك يعمل، لكنه غير مرتبط بمؤسسة. اطلب من صاحب الحساب دعوتك من جديد.')}>
      <div className="actions"><form action={signOut.bind(null, lang)}><button className="btn">{say('Sign out', 'تسجيل الخروج')}</button></form><Link className="btn line" href={`/${lang}/contact?type=question`}>{say('Contact us', 'تواصل معنا')}</Link></div>
    </Narrow>
  );
}
