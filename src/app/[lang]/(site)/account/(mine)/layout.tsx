import { signOut } from '@/actions/account';
import { SubNav } from '@/components/SubNav';
import { requireClient } from '@/lib/access';
import { words } from '@/lib/form';
import { asLang } from '@/lib/i18n';

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const lang = asLang((await params).lang); const say = words(lang);
  const me = await requireClient(lang);
  return (
    <>
      <div className="acct-bar"><div className="wrap">
        <p><b><bdi>{me.organisation.legalName}</bdi></b>{me.organisation.kind === 'organisation' && <span className="muted"> <bdi>{me.user.name}</bdi></span>}</p>
        <SubNav label={say('Your account', 'حسابك')} items={[[`/${lang}/account`, say('Overview', 'نظرة عامة')], [`/${lang}/account/applications`, say('Applications', 'الطلبات')], [`/${lang}/account/certificates`, say('Courses and certificates', 'الدورات والشهادات')], ...(['owner', 'finance'].includes(me.membership.role) ? [[`/${lang}/account/billing`, say('Invoices and payments', 'الفواتير والدفعات')] as [string, string]] : []), [`/${lang}/account/library`, say('Files and logo', 'الملفات والشعار')], [`/${lang}/account/profile`, say('Details', 'البيانات')], [`/${lang}/account/security`, say('Password and devices', 'كلمة المرور والأجهزة')]]} />
        <form action={signOut.bind(null, lang)}><button className="link-btn">{say('Sign out', 'تسجيل الخروج')}</button></form>
      </div></div>
      {children}
    </>
  );
}
