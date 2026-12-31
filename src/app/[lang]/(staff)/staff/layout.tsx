import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { signOut } from '@/actions/account';
import { Narrow } from '@/components/AccountShell';
import { LangSwitch } from '@/components/HeaderNav';
import { StaffNav } from '@/components/StaffNav';
import { db } from '@/db';
import { staffMembers } from '@/db/schema';
import { current } from '@/lib/access';
import { staffReady } from '@/lib/auth';
import { words } from '@/lib/form';
import { asLang } from '@/lib/i18n';
import { PrintButton } from '@/components/PrintButton';
import { kickDaily } from '@/lib/jobs';
import { menuFor } from '@/lib/staff-pages';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: { default: 'Staff', template: '%s | ICPD Staff' }, robots: { index: false, follow: false } };

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const lang = asLang((await params).lang); const say = words(lang);
  const ready = staffReady();
  const me = await current();
  const inside = me?.user.kind === 'staff' && me.user.twoFactorEnabled;
  const roles = inside ? (await db().select().from(staffMembers).where(eq(staffMembers.userId, me.user.id)))[0]?.roles ?? [] : [];
  if (inside && ready) kickDaily();
  if (inside && ready) return (
    <div className="panel">
      <aside className="panel-side on-navy">
        <Link className="brand" href={`/${lang}/staff`}><Image src="/brand/seal-192.png" width={44} height={44} alt="" /><span>{say('ICPD admin', 'إدارة ICPD')}</span></Link>
        <StaffNav label={say('Staff pages', 'صفحات الموظفين')} open={say('Menu', 'القائمة')} close={say('Close', 'إغلاق')} home={{ href: `/${lang}/staff`, icon: 'home', label: say('Dashboard', 'لوحة التحكم') }}
          groups={menuFor(roles).map((g) => ({ title: g.title[lang], pages: g.pages.map((p) => ({ href: `/${lang}/staff${p.href}`, icon: p.icon, label: p.label[lang] })) }))} />
      </aside>
      <div className="panel-main">
        <header className="panel-top">
          <p><b><bdi>{me.user.name}</bdi></b></p>
          <Link href={`/${lang}/staff/security`}>{say('My password', 'كلمة مروري')}</Link>
          <Link href={`/${lang}`} target="_blank">{say('View website', 'عرض الموقع')}</Link>
          <PrintButton label={say('Print or save as PDF', 'طباعة أو حفظ PDF')} />
          <LangSwitch lang={lang} />
          <form action={signOut.bind(null, lang)}><button className="link-btn">{say('Sign out', 'تسجيل الخروج')}</button></form>
        </header>
        <main id="main">{children}</main>
      </div>
    </div>
  );
  return (
    <>
      <header className="staff-head on-navy"><div className="wrap">
        <Link className="brand" href={`/${lang}/staff`}><Image src="/brand/seal-192.png" width={44} height={44} alt="" /><span>{say('ICPD staff', 'موظفو ICPD')}</span></Link>
        <LangSwitch lang={lang} />
      </div></header>
      <main id="main">{ready ? children : (
        <Narrow title={say('Staff sign-in is not set up', 'لم يُعدّ دخول الموظفين بعد')} lead={say('The settings listed in the project guide (README) are missing or incomplete.', 'الإعدادات المذكورة في دليل المشروع (README) ناقصة أو غير مكتملة.')} />
      )}</main>
    </>
  );
}
