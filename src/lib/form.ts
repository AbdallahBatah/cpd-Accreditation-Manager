import type { Lang } from './i18n';

/** A one-use link for someone else. It travels only in the answer to the person who made it, and is never stored or logged. */
export type SharedLink = { url: string; name: string; email: string; subject: string; message: string; days: number; emailed: boolean | null };
export type FormState = { ok?: boolean; message?: string; errors?: Record<string, string>; link?: SharedLink } | null;
export const words = (lang: Lang) => (en: string, ar: string) => (lang === 'ar' ? ar : en);

/** Reads one text value from a submitted form, trimmed and cut to a safe length. */
export const field = (d: FormData, name: string, max = 200) => {
  const v = d.get(name);
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
};
/** Passwords are never trimmed. */
export const secretField = (d: FormData, name: string) => {
  const v = d.get(name);
  return typeof v === 'string' ? v : '';
};
export const isEmail = (v: string) => v.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

/** Accepts "example.com" as well as a full address, and only ever returns http(s). Returns null when it is not a web address. */
export function webAddress(v: string, host?: RegExp) {
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`);
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.') || u.username || (host && !host.test(u.hostname))) return null;
    return u.toString();
  } catch { return null; }
}
export const LINKEDIN = /(^|\.)linkedin\.com$/i;
export const INSTAGRAM = /(^|\.)instagram\.com$/i;
