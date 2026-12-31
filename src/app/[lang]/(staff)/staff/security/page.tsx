import { changePassword, signOutElsewhere } from '@/actions/account';
import { ActionForm, PasswordField } from '@/components/ActionForm';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'كلمة مروري' : 'My password' });
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  await requireStaff(lang);
  return (
    <section className="band sheet"><div className="wrap split">
      <div><h1 className="acct-title">{say('Change my password', 'تغيير كلمة مروري')}</h1>
        <ActionForm action={changePassword.bind(null, lang)} submit={say('Change password', 'غيّر كلمة المرور')} busy={say('Saving', 'جارٍ الحفظ')} resetOnOk>
          <PasswordField lang={lang} name="currentPassword" label={say('Current password', 'كلمة المرور الحالية')} />
          <PasswordField lang={lang} fresh label={say('New password', 'كلمة المرور الجديدة')} hint={say('At least 12 characters.', '12 حرفاً على الأقل.')} />
        </ActionForm></div>
      <div className="stack"><h2 className="mid">{say('Other devices', 'الأجهزة الأخرى')}</h2><p>{say('If you left your account open somewhere else, you can close it from here.', 'إذا تركت حسابك مفتوحاً على جهاز آخر، يمكنك إغلاقه من هنا.')}</p>
        <ActionForm action={signOutElsewhere.bind(null, lang)} submit={say('Sign out my other devices', 'سجّل خروج أجهزتي الأخرى')} busy="…" className="btn line" /></div>
    </div></section>
  );
}
