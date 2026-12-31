import Link from 'next/link';
import type { ReactNode } from 'react';

export type SortBy = { path: string; query: Record<string, string>; sort: string; /** The address part to use when a page has two lists. */ name?: string };
/** A column heading that puts the list in order: up on the first press, down on the second. */
export function SortTh({ by, col, children }: { by?: SortBy; col: string; children: ReactNode }) {
  if (!by) return <th>{children}</th>;
  const up = by.sort === col, down = by.sort === `-${col}`; const query = new URLSearchParams(Object.entries({ ...by.query, [by.name ?? 'sort']: up ? `-${col}` : col }).filter(([, v]) => v));
  return <th aria-sort={up ? 'ascending' : down ? 'descending' : undefined}><Link className="sort" scroll={false} href={`${by.path}?${query}`}>{children}<svg viewBox="0 0 10 14" width="9" height="13" aria-hidden="true"><path d="M5 1l4 5H1z" opacity={up ? 1 : 0.3} /><path d="M5 13L1 8h8z" opacity={down ? 1 : 0.3} /></svg></Link></th>;
}
