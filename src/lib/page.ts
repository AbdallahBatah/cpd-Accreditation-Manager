import { syncContent, wording } from './content';
import { asLang } from './i18n';
export type PageParams<X = object> = { params: Promise<{ lang: string } & X>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function read(params: Promise<{ lang: string }>) {
  const lang = asLang((await params).lang);
  await syncContent();
  return { lang, ar: lang === 'ar', L: wording(lang) };
}
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
