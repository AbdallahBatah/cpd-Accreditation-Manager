import Link from 'next/link';
import { confirmEmail } from '@/actions/account';
import { Narrow } from '@/components/AccountShell';
import { ActionForm } from '@/components/ActionForm';
import { accountsMode } from '@/lib/accounts';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { tokenWorks } from '@/lib/tokens';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'تأكيد البريد' : 'Confirm your email' });
/** Needs a click, because some mail systems open every link to check it and would use the link up. */
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const token = one((await searchParams).token);
  if ((await accountsMode()) !== 'closed' && token && await tokenWorks(token, 'confirm_email')) {
    return (
      <Narrow title={say('Confirm your email', 'أكّد بريدك الإلكتروني')} lead={say('One click and your account is open.', 'ضغطة واحدة ويُفتح حسابك.')}>
        <ActionForm action={confirmEmail.bind(null, lang)} submit={say('Confirm my email', 'تأكيد بريدي')} busy={say('Confirming', 'جارٍ التأكيد')}><input type="hidden" name="token" value={token} /></ActionForm>
      </Narrow>
    );
  }
  return (
    <Narrow title={say('This link no longer works', 'لم يعد هذا الرابط صالحاً')} lead={say('It has already been used, or it has expired. If you have confirmed your address, just sign in.', 'استُخدم من قبل أو انتهت صلاحيته. إذا أكدت بريدك سابقاً، فسجّل الدخول مباشرة.')}>
      <div className="actions"><Link className="btn" href={`/${lang}/account/sign-in`}>{say('Sign in', 'تسجيل الدخول')}</Link><Link className="btn line" href={`/${lang}/account/check-email`}>{say('Get a new link', 'اطلب رابطاً جديداً')}</Link></div>
    </Narrow>
  );
}
