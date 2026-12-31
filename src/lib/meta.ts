import type { Metadata } from 'next';
import { asLang, type T } from './i18n';

export function pageMeta(langParam: string, path: string, title: T, description: T): Metadata {
  const lang = asLang(langParam);
  return {
    title: title[lang],
    description: description[lang],
    alternates: {
      canonical: `/${lang}${path}`,
      languages: { en: `/en${path}`, ar: `/ar${path}`, 'x-default': `/en${path}` },
    },
    openGraph: { title: title[lang], description: description[lang], images: ['/brand/og.png'], locale: lang === 'ar' ? 'ar' : 'en_GB' },
  };
}
