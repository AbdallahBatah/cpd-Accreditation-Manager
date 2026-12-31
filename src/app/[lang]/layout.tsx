import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { isLang, langs } from '@/lib/i18n';
import { site } from '@/lib/site';
import '../globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: 'International CPD', template: '%s | International CPD' },
  icons: { icon: '/brand/icon.png', apple: '/brand/seal-192.png' },
};
export const viewport: Viewport = { themeColor: '#12174a' };
export const generateStaticParams = () => langs.map((lang) => ({ lang }));

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <body>
        <a className="skip" href="#main">{lang === 'ar' ? 'انتقل إلى المحتوى' : 'Skip to content'}</a>
        {children}
      </body>
    </html>
  );
}
