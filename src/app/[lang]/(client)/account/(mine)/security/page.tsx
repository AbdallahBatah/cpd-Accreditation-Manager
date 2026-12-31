import { and, count, eq, gt } from 'drizzle-orm';
import { changePassword, signOutElsewhere } from '@/actions/account';
import { ActionForm, PasswordField } from '@/components/ActionForm';
import { db } from '@/db';
import { sessions } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'كلمة المرور والأجهزة' : 'Password and devices' });
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { user } = await requireClient(lang);
  const [{ n }] = await db().select({ n: count() }).from(sessions).where(and(eq(sessions.userId, user.id), gt(sessions.expiresAt, new Date())));
  return (
    <section className="band sheet"><div className="wrap split">
      <div>
        <h1 className="acct-title">{say('Change your password', 'تغيير كلمة المرور')}</h1>
        <ActionForm action={changePassword.bind(null, lang)} submit={say('Change password', 'غيّر كلمة المرور')} busy={say('Saving', 'جارٍ الحفظ')} resetOnOk>
          <PasswordField lang={lang} name="currentPassword" label={say('Current password', 'كلمة المرور الحالية')} />
          <PasswordField lang={lang} fresh label={say('New password', 'كلمة المرور الجديدة')} hint={say('At least 12 characters.', '12 حرفاً على الأقل.')} />
        </ActionForm>
      </div>
      <div>
        <h2 className="mid">{say('Signed-in devices', 'الأجهزة المتصلة')}</h2>
        <p style={{ margin: '1rem 0 1.6rem' }}>{n <= 1 ? say('You are signed in on this device only.', 'أنت متصل من هذا الجهاز فقط.') : say(`You are signed in on ${n} devices, including this one.`, `عدد الأجهزة المتصلة بحسابك، بما فيها هذا الجهاز: ${n}`)}</p>
        {n > 1 && <ActionForm action={signOutElsewhere.bind(null, lang)} submit={say('Sign out the others', 'سجّل خروج الأجهزة الأخرى')} busy={say('Signing out', 'جارٍ تسجيل الخروج')} className="btn line" />}
      </div>
    </div></section>
  );
}
