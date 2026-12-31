import type { Lang } from '@/lib/i18n';
import { words } from '@/lib/form';

/** Downloads of exactly what the list below shows, across all of its pages. */
export function ExportLinks({ lang, list, query = {} }: { lang: Lang; list: string; query?: Record<string, string> }) {
  const say = words(lang); const to = (format: string) => `/api/export/${list}?${new URLSearchParams([...Object.entries(query).filter(([, v]) => v), ['lang', lang], ['format', format]])}`;
  return <p className="exports no-print"><span className="muted">{say('Download:', 'تنزيل:')}</span> <a href={to('xlsx')} download>Excel</a> <a href={to('pdf')} download>PDF</a></p>;
}
