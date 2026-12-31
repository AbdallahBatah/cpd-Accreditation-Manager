'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { StaffIcon } from './StaffIcon';

type Item = { href: string; icon: string; label: string };
export function StaffNav({ home, groups, label, open: openText, close }: { home: Item; groups: { title: string; pages: Item[] }[]; label: string; open: string; close: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const item = (p: Item) => <li key={p.href}><Link href={p.href} aria-current={path === p.href || (p !== home && path.startsWith(`${p.href}/`)) ? 'page' : undefined}><StaffIcon name={p.icon} />{p.label}</Link></li>;
  return (
    <>
      <button type="button" className="btn line panel-toggle" aria-expanded={open} aria-controls="staff-nav" onClick={() => setOpen(!open)}>{open ? close : openText}</button>
      <nav id="staff-nav" className={open ? 'open' : undefined} aria-label={label}>
        <ul>{item(home)}</ul>
        {groups.map((g) => <div key={g.title}><h2>{g.title}</h2><ul>{g.pages.map(item)}</ul></div>)}
      </nav>
    </>
  );
}
