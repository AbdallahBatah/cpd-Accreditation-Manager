'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function SubNav({ label, items }: { label: string; items: [string, string][] }) {
  const path = usePathname();
  return <nav className="subnav" aria-label={label}><ul>{items.map(([href, text]) => <li key={href}><Link href={href} aria-current={path === href || (href.endsWith('/applications') && path.startsWith(`${href}/`)) ? 'page' : undefined}>{text}</Link></li>)}</ul></nav>;
}
