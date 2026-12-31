import type { Metadata } from 'next';
import Link from 'next/link';
import { Narrow } from '@/components/AccountShell';
import { accountsMode } from '@/lib/accounts';
import { words } from '@/lib/form';
import { asLang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const lang = asLang((await params).lang); const say = words(lang);
  if ((await accountsMode()) !== 'closed') return children;
  return (
    <Narrow title={say('Accounts are not open yet', 'الحسابات غير متاحة بعد')} lead={say('You can still ask for a quotation and prepare your evidence.', 'يمكنك مع ذلك طلب عرض سعر وتجهيز أدلتك.')}>
      <div className="actions"><Link className="btn" href={`/${lang}/contact?type=quotation`}>{say('Request a quotation', 'اطلب عرض سعر')}</Link><Link className="btn line" href={`/${lang}/readiness`}>{say('Evidence checklist', 'قائمة الأدلة')}</Link></div>
    </Narrow>
  );
}
