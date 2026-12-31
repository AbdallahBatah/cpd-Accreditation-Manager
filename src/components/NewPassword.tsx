import Link from 'next/link';
import { setPassword } from '@/actions/account';
import { Gate } from '@/components/AccountShell';
import { ActionForm, PasswordField, Tick } from '@/components/ActionForm';
import { staffReady } from '@/lib/auth';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { tokenWorks } from '@/lib/tokens';

export async function NewPassword({ lang, token, purpose, area = 'account' }: { lang: Lang; token: string; area?: 'account' | 'staff'; purpose: 'reset_password' | 'staff_invite' | 'client_invite' }) {
  const say = words(lang); const invite = purpose !== 'reset_password'; const client = purpose === 'client_invite';
  if (client) area = 'account'; else if (invite) area = 'staff';
  if (!staffReady() || !token || !(await tokenWorks(token, purpose))) {
    return (
      <Gate lang={lang} area={area} title={say('This link no longer works', 'لم يعد هذا الرابط صالحاً')} lead={invite
        ? say('It has already been used, or it has expired. Ask the person who invited you for a new one.', 'استُخدم من قبل أو انتهت صلاحيته. اطلب دعوة جديدة ممن دعاك.')
        : say('It has already been used, or it has expired.', 'استُخدم من قبل أو انتهت صلاحيته.')}>
        {!invite && <Link className="btn" href={`/${lang}/${area}/forgot`}>{say('Get a new link', 'اطلب رابطاً جديداً')}</Link>}
      </Gate>
    );
  }
  return (
    <Gate lang={lang} area={area} title={client ? say('Open your account', 'افتح حسابك') : invite ? say('Set up your staff account', 'إعداد حساب الموظف') : say('Choose a new password', 'اختر كلمة مرور جديدة')} lead={invite ? undefined : say('Every device that is signed in now will be signed out.', 'سيُسجَّل خروج جميع الأجهزة المتصلة حالياً.')}>
      <ActionForm action={setPassword.bind(null, lang, purpose)} submit={say('Save password', 'حفظ كلمة المرور')} busy={say('Saving', 'جارٍ الحفظ')}>
        <input type="hidden" name="token" value={token} />
        <PasswordField lang={lang} fresh label={say('New password', 'كلمة المرور الجديدة')} hint={say('At least 12 characters. A few unrelated words work well.', '12 حرفاً على الأقل. بضع كلمات غير مترابطة خيار جيد.')} />
        {client && <><Tick name="terms">{say('I accept the ', 'أوافق على ')}<Link href={`/${lang}/terms`} target="_blank">{say('terms of use', 'شروط الاستخدام')}</Link>{say(' and have read the ', ' واطلعت على ')}<Link href={`/${lang}/privacy`} target="_blank">{say('privacy notice', 'إشعار الخصوصية')}</Link>.</Tick><div className="gap" /></>}
      </ActionForm>
    </Gate>
  );
}
