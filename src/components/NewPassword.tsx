import Link from 'next/link';
import { setPassword } from '@/actions/account';
import { Gate } from '@/components/AccountShell';
import { ActionForm, PasswordField } from '@/components/ActionForm';
import { staffReady } from '@/lib/auth';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { tokenWorks } from '@/lib/tokens';

export async function NewPassword({ lang, token, purpose, area = 'account' }: { lang: Lang; token: string; area?: 'account' | 'staff'; purpose: 'reset_password' | 'staff_invite' }) {
  const say = words(lang); const invite = purpose === 'staff_invite';
  if (!staffReady() || !token || !(await tokenWorks(token, purpose))) {
    return (
      <Gate lang={lang} area={invite ? 'staff' : area} title={say('This link no longer works', 'لم يعد هذا الرابط صالحاً')} lead={invite
        ? say('It has already been used, or it has expired. Ask your system manager for a new invitation.', 'استُخدم من قبل أو انتهت صلاحيته. اطلب دعوة جديدة من مدير النظام.')
        : say('It has already been used, or it has expired.', 'استُخدم من قبل أو انتهت صلاحيته.')}>
        {!invite && <Link className="btn" href={`/${lang}/${area}/forgot`}>{say('Get a new link', 'اطلب رابطاً جديداً')}</Link>}
      </Gate>
    );
  }
  return (
    <Gate lang={lang} area={invite ? 'staff' : area} title={invite ? say('Set up your staff account', 'إعداد حساب الموظف') : say('Choose a new password', 'اختر كلمة مرور جديدة')} lead={invite ? undefined : say('Every device that is signed in now will be signed out.', 'سيُسجَّل خروج جميع الأجهزة المتصلة حالياً.')}>
      <ActionForm action={setPassword.bind(null, lang, purpose)} submit={say('Save password', 'حفظ كلمة المرور')} busy={say('Saving', 'جارٍ الحفظ')}>
        <input type="hidden" name="token" value={token} />
        <PasswordField lang={lang} fresh label={say('New password', 'كلمة المرور الجديدة')} hint={say('At least 12 characters. A few unrelated words work well.', '12 حرفاً على الأقل. بضع كلمات غير مترابطة خيار جيد.')} />
      </ActionForm>
    </Gate>
  );
}
