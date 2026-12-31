'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { mainNav } from '@/content/nav';
import type { Lang } from '@/lib/i18n';

export function HeaderNav({ lang }: { lang: Lang }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);

  return (
    <>
      <button type="button" className="menu-btn" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>
        {open ? (lang === 'ar' ? 'إغلاق' : 'Close') : lang === 'ar' ? 'القائمة' : 'Menu'}
      </button>
      <nav id="main-nav" className="mainnav" data-open={open} aria-label={lang === 'ar' ? 'القائمة الرئيسية' : 'Main'}>
        <ul>
          {mainNav.map((n) => {
            const href = `/${lang}${n.href}`;
            const here = path === href ? 'page' : path.startsWith(`${href}/`) ? 'true' : undefined;
            return <li key={href}><Link href={href} aria-current={here}>{n.label[lang]}</Link></li>;
          })}
          <li><Link className="btn" href={`/${lang}/contact?type=quotation`}>{lang === 'ar' ? 'اطلب عرض سعر' : 'Request a quotation'}</Link></li>
        </ul>
      </nav>
    </>
  );
}

/** Switches language and stays on the page the visitor is reading. */
export function LangSwitch({ lang }: { lang: Lang }) {
  const path = usePathname();
  const other = lang === 'ar' ? 'en' : 'ar';
  return (
    <a href={path.replace(/^\/(en|ar)/, `/${other}`)} hrefLang={other} lang={other}
      onClick={(e) => { if (window.location.search) { e.preventDefault(); window.location.href = e.currentTarget.href + window.location.search; } }}>
      {other === 'ar' ? 'العربية' : 'English'}
    </a>
  );
}
