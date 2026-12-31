import type { Metadata } from 'next';
import { and, count, eq } from 'drizzle-orm';
import Image from 'next/image';
import Link from 'next/link';
import { signOut } from '@/actions/account';
import { LangSwitch } from '@/components/HeaderNav';
import { PrintButton } from '@/components/PrintButton';
import { StaffNav } from '@/components/StaffNav';
import { db } from '@/db';
import { agreements, conversations } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { words } from '@/lib/form';
import { asLang } from '@/lib/i18n';
import { kickDaily } from '@/lib/jobs';
import { issueBlock, providerOf } from '@/lib/providers';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The client's own panel, in the same form as the staff panel. */
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const lang = asLang((await params).lang); const say = words(lang); const me = await requireClient(lang); kickDaily(); const p = await providerOf(me.organisation.id);
  const [[sign], [talk]] = p ? await Promise.all([db().select({ n: count() }).from(agreements).where(and(eq(agreements.providerId, p.id), eq(agreements.state, 'sent'))), db().select({ unread: conversations.clientUnread }).from(conversations).where(eq(conversations.providerId, p.id))]) : [[{ n: 0 }], []];
  const at = (href: string, icon: string, label: string, n = 0) => ({ href: `/${lang}/account${href}`, icon, label, n }); const role = me.membership.role;
  const groups = [
    { title: say('Training', 'التدريب'), pages: [...(p && !issueBlock(p) && ['owner', 'editor'].includes(role) ? [at('/certificates/issue', 'certificates', say('Issue certificates', 'إصدار الشهادات'))] : []), at('/certificates', 'courses', say('Courses and certificates', 'الدورات والشهادات')), at('/course-requests', 'requests', say('Request a course', 'طلب دورة جديدة')), at('/applications', 'applications', say('Applications', 'طلبات الاعتماد'))] },
    ...(['owner', 'finance'].includes(role) ? [{ title: say('Money', 'المالية'), pages: [at('/billing', 'invoices', say('Invoices and payments', 'الفواتير والدفعات'))] }] : []),
    { title: say('With International CPD', 'مع International CPD'), pages: [at('/messages', 'messages', say('Messages', 'المحادثات'), talk?.unread ? 1 : 0), at('/resources', 'library', say('Templates and policies', 'النماذج والسياسات')), at('/agreements', 'agreements', say('Agreements', 'الاتفاقيات'), sign.n)] },
    { title: say('Your company', 'شركتك'), pages: [at('/profile', 'clients', say('Company profile', 'ملف الشركة')), at('/library', 'content', say('Files, logo and signatures', 'الملفات والشعار والتواقيع')), at('/public-page', 'providers', say('Public page', 'الصفحة العامة')), at('/security', 'settings', say('Password and devices', 'كلمة المرور والأجهزة'))] },
  ];
  return (
    <div className="panel">
      <aside className="panel-side on-navy">
        <Link className="brand" href={`/${lang}/account`}><Image src="/brand/seal-192.png" width={44} height={44} alt="" /><span lang="en" dir="ltr">International CPD</span></Link>
        <StaffNav label={say('Your account', 'حسابك')} open={say('Menu', 'القائمة')} close={say('Close', 'إغلاق')} home={at('', 'home', say('Overview', 'نظرة عامة'))} groups={groups} waiting={say('waiting', 'بانتظارك')} />
      </aside>
      <div className="panel-main">
        <header className="panel-top">
          <p><b><bdi>{me.organisation.legalName}</bdi></b>{me.organisation.kind === 'organisation' && <span className="muted"> <bdi>{me.user.name}</bdi></span>}</p>
          <Link href={`/${lang}`} target="_blank">{say('View website', 'عرض الموقع')}</Link>
          <PrintButton label={say('Print or save as PDF', 'طباعة أو حفظ PDF')} />
          <LangSwitch lang={lang} />
          <form action={signOut.bind(null, lang)}><button className="link-btn">{say('Sign out', 'تسجيل الخروج')}</button></form>
        </header>
        <main id="main">{children}</main>
      </div>
    </div>
  );
}
