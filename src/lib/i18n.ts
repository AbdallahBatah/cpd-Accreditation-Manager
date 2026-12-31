export const langs = ['en', 'ar'] as const;
export type Lang = (typeof langs)[number];
export type T = { en: string; ar: string };

export const isLang = (v: string): v is Lang => (langs as readonly string[]).includes(v);
export const pick = (lang: Lang) => (t: T) => t[lang];
export const asLang = (v: string): Lang => (isLang(v) ? v : 'en');
