'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { StaffIcon } from './StaffIcon';

type Item = { href: string; icon: string; label: string; n?: number };
export function StaffNav({ home, groups, label, open: openText, close, waiting = '' }: { waiting?: string; home: Item; groups: { title: string; pages: Item[] }[]; label: string; open: string; close: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  // The most exact address wins, so a page inside a section does not mark two entries.
  const here = [home, ...groups.flatMap((g) => g.pages)].filter((p) => path === p.href || (p !== home && path.startsWith(`${p.href}/`))).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const item = (p: Item) => <li key={p.href}><Link href={p.href} aria-current={p.href === here ? 'page' : undefined}><StaffIcon name={p.icon} />{p.label}{!!p.n && <b className="count" aria-label={`${p.n} ${waiting}`}>{p.n}</b>}</Link></li>;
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
