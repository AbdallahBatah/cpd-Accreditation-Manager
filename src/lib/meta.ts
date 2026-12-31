import type { Metadata } from 'next';
import { syncContent, text } from './content';
import { asLang, type T } from './i18n';

export async function pageMeta(langParam: string, path: string, titleIn: T, descriptionIn: T): Promise<Metadata> {
  const lang = asLang(langParam);
  await syncContent();
  const title = text(titleIn); const description = text(descriptionIn);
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
