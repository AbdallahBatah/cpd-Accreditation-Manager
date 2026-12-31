import Link from 'next/link';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';

export type Filter = { name: string; label: string; value: string; options?: [string, string][]; type?: 'date' };
/** Search and filters in the page address, so a filtered list can be bookmarked or sent to a colleague. */
export function Filters({ lang, path, items }: { lang: Lang; path: string; items: Filter[] }) {
  const say = words(lang); const some = items.some((i) => i.value);
  return (
    <form className="filters" method="get" role="search">
      {items.map((i) => (
        <div className={`field${!i.options && !i.type ? ' wide' : ''}`} key={i.name}><label htmlFor={`f-${i.name}`}>{i.label}</label>
          {i.options ? <select id={`f-${i.name}`} name={i.name} defaultValue={i.value}><option value="">{say('All', 'الكل')}</option>{i.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            : <input id={`f-${i.name}`} name={i.name} type={i.type ?? 'search'} defaultValue={i.value} dir={i.type ? undefined : 'auto'} maxLength={80} />}</div>))}
      <div className="filter-actions"><button className="btn line">{say('Show', 'عرض')}</button>{some && <Link href={path}>{say('Clear filters', 'مسح الفلاتر')}</Link>}</div>
    </form>
  );
}

export const PER_PAGE = 50;
export const pageOf = (v: string) => Math.min(10_000, Math.max(1, Number.parseInt(v, 10) || 1));
export const likeText = (v: string) => `%${v.replace(/[\\%_]/g, '\\$&')}%`;
export const pick = <X extends string>(v: string, from: readonly X[]) => from.find((x) => x === v);
export const isDay = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : '');

export function Pages({ lang, path, query, page, total }: { lang: Lang; path: string; query: Record<string, string>; page: number; total: number }) {
  const say = words(lang); const last = Math.max(1, Math.ceil(total / PER_PAGE));
  const to = (n: number) => `${path}?${new URLSearchParams([...Object.entries(query).filter(([, v]) => v), ['page', String(n)]])}`;
  if (last === 1) return null;
  return <nav className="pages" aria-label={say('Pages', 'الصفحات')}>{page > 1 && <Link href={to(page - 1)}>{say('Previous', 'السابق')}</Link>}<span>{say(`Page ${page} of ${last}`, `صفحة ${page} من ${last}`)}</span>{page < last && <Link href={to(page + 1)}>{say('Next', 'التالي')}</Link>}</nav>;
}
