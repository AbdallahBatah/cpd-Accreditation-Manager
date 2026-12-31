import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { signOut } from '@/actions/account';
import { Narrow } from '@/components/AccountShell';
import { LangSwitch } from '@/components/HeaderNav';
import { SubNav } from '@/components/SubNav';
import { db } from '@/db';
import { staffMembers } from '@/db/schema';
import { current } from '@/lib/access';
import { staffReady } from '@/lib/auth';
import { words } from '@/lib/form';
import { asLang } from '@/lib/i18n';
import { staffPages } from '@/lib/staff-pages';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: { default: 'Staff', template: '%s | ICPD Staff' }, robots: { index: false, follow: false } };

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const lang = asLang((await params).lang); const say = words(lang);
  const ready = staffReady();
  const me = await current();
  const inside = me?.user.kind === 'staff' && me.user.twoFactorEnabled;
  const roles = inside ? (await db().select().from(staffMembers).where(eq(staffMembers.userId, me.user.id)))[0]?.roles ?? [] : [];
  return (
    <>
      <header className="staff-head on-navy"><div className="wrap">
        <Link className="brand" href={`/${lang}/staff`}><Image src="/brand/seal-192.png" width={44} height={44} alt="" /><span>{say('ICPD staff', 'موظفو ICPD')}</span></Link>
        <LangSwitch lang={lang} />
        {inside && <form action={signOut.bind(null, lang)}><button className="link-btn">{say('Sign out', 'تسجيل الخروج')}</button></form>}
      </div></header>
      {inside && <div className="acct-bar"><div className="wrap"><p><b><bdi>{me.user.name}</bdi></b></p><SubNav label={say('Staff pages', 'صفحات الموظفين')} items={staffPages.filter((p) => p.roles.some((r) => roles.includes(r))).map((p) => [`/${lang}/staff${p.href}`, p.label[lang]])} /></div></div>}
      <main id="main">{ready ? children : (
        <Narrow title={say('Staff sign-in is not set up', 'لم يُعدّ دخول الموظفين بعد')} lead={say('The settings listed in the project guide (README) are missing or incomplete.', 'الإعدادات المذكورة في دليل المشروع (README) ناقصة أو غير مكتملة.')} />
      )}</main>
    </>
  );
}
