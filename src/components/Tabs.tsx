'use client';

import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';

export type Tab = { id: string; text: string; n?: number; body: ReactNode };
/** One part of a long page at a time. Every part stays on the page, so what was typed is kept and a link such as #invoices opens the right one. */
export function Tabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  const [on, set] = useState(tabs[0].id); const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const go = (smooth: boolean) => {
      const h = decodeURIComponent(location.hash.slice(1)); if (!h) return;
      const tab = h.startsWith('tab-') ? h.slice(4) : document.getElementById(h)?.closest<HTMLElement>('[data-tab]')?.dataset.tab; if (!tab || !document.getElementById(`panel-${tab}`)) return;
      set(tab); requestAnimationFrame(() => { const el = document.getElementById(h); if (!el) return; if (el instanceof HTMLDetailsElement) el.open = true; el.scrollIntoView({ behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto', block: 'start' }); });
    };
    // Pressing the same link twice does not change the address, so presses are watched as well.
    const press = (e: MouseEvent) => { const a = (e.target as Element).closest?.('a[href*="#"]') as HTMLAnchorElement | null; if (a && a.pathname === location.pathname) setTimeout(() => go(true)); };
    const moved = () => go(false); go(false); window.addEventListener('hashchange', moved); document.addEventListener('click', press);
    return () => { window.removeEventListener('hashchange', moved); document.removeEventListener('click', press); };
  }, []);
  const open = (id: string) => { set(id); history.replaceState(history.state, '', `#tab-${id}`); };
  const keys = (e: KeyboardEvent) => {
    const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!way) return; e.preventDefault(); const flip = document.documentElement.dir === 'rtl' ? -1 : 1;
    const i = (tabs.findIndex((t) => t.id === on) + way * flip + tabs.length) % tabs.length; open(tabs[i].id); (bar.current?.children[i] as HTMLElement)?.focus();
  };
  return (
    <div className="parts-of-page">
      <div className="tab-bar" role="tablist" aria-label={label} ref={bar} onKeyDown={keys}>{tabs.map((t) => <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={on === t.id} aria-controls={`panel-${t.id}`} tabIndex={on === t.id ? 0 : -1} onClick={() => open(t.id)}>{t.text}{!!t.n && <b>{t.n}</b>}</button>)}</div>
      {tabs.map((t) => <div key={t.id} role="tabpanel" id={`panel-${t.id}`} data-tab={t.id} aria-labelledby={`tab-${t.id}`} hidden={on !== t.id}>{t.body}</div>)}
    </div>
  );
}
