'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { CategoryIcon } from '@/components/CategoryIcon';
import { Lookup } from '@/components/Lookup';
import type { MenuEntry } from '@/content/nav';
import type { Lang, T } from '@/lib/i18n';

type Link3 = { href: string; label: T; text: T };
export type MenuCategory = { slug: string; name: T; group: T };
const wide = () => window.matchMedia('(min-width: 68.01rem)').matches;

export function HeaderNav({ lang, categories, menu, processLinks, checkLinks }: { lang: Lang; categories: MenuCategory[]; menu: MenuEntry[]; processLinks: Link3[]; checkLinks: Link3[] }) {
  const path = usePathname();
  const ar = lang === 'ar';
  const [open, setOpen] = useState(false); // the whole menu, on small screens
  const [panel, setPanel] = useState<MenuEntry['panel']>();
  const nav = useRef<HTMLElement>(null);
  const timer = useRef(0);
  const later = (next: MenuEntry['panel'], ms: number) => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setPanel(next), ms); };
  const shut = () => { window.clearTimeout(timer.current); setOpen(false); setPanel(undefined); };

  useEffect(() => { shut(); return () => window.clearTimeout(timer.current); }, [path]);
  useEffect(() => {
    if (!open && !panel) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const button = nav.current?.querySelector<HTMLElement>('button[aria-expanded="true"]');
      if (panel && nav.current?.contains(document.activeElement)) button?.focus();
      if (panel) setPanel(undefined); else setOpen(false);
    };
    const outside = (e: Event) => { if (wide() && !nav.current?.contains(e.target as Node)) setPanel(undefined); };
    window.addEventListener('keydown', key);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => { window.removeEventListener('keydown', key); document.removeEventListener('pointerdown', outside); document.removeEventListener('focusin', outside); };
  }, [open, panel]);

  const hover = (next: MenuEntry['panel'], ms: number) => (e: PointerEvent) => { if (e.pointerType === 'mouse' && wide()) later(next, ms); };
  const here = (href: string) => (path === href ? 'page' : path.startsWith(`${href}/`) ? 'true' : undefined);
  const link = (href: string, children: ReactNode) => <Link href={`/${lang}${href}`} aria-current={here(`/${lang}${href}`)} onClick={shut}>{children}</Link>;
  const entry = (href: string, icon: string, label: T, text: T) => <li key={href}>{link(href, <><CategoryIcon slug={icon} /><b>{label[lang]}</b><span>{text[lang]}</span></>)}</li>;
  const described = (items: Link3[]) => items.map((i) => entry(i.href, i.href, i.label, i.text));

  const panels: Record<NonNullable<MenuEntry['panel']>, ReactNode> = {
    categories: (
      <>
        <ul className="mega-links three">{categories.map((s) => entry(`/accreditation/${s.slug}`, s.slug, s.name, s.group))}</ul>
        <div className="mega-side on-navy">
          <CategoryIcon slug="ask" />
          <p className="mega-title">{ar ? 'لست متأكداً من فئتك؟' : 'Not sure which one fits?'}</p>
          <p>{ar ? 'صف لنا نشاطك ونخبرك بالفئة المناسبة وما تحتاجه من أدلة.' : 'Describe your activity and we will tell you the category and the evidence it needs.'}</p>
          <p>{link('/contact', ar ? 'اسألنا' : 'Ask us')}</p>
          <p>{link('/accreditation', ar ? 'قارن الفئات التسع' : 'Compare all nine categories')}</p>
        </div>
      </>
    ),
    process: (
      <>
        <ul className="mega-links">{described(processLinks)}</ul>
        <div className="mega-side on-navy">
          <CategoryIcon slug="separate" />
          <p className="mega-title">{ar ? 'من يقيّم لا يقرّر' : 'The person who assesses never decides'}</p>
          <p>{ar ? 'يراجع مقيّم أدلتك، ثم يتخذ القرار شخص آخر لم يشارك في التقييم.' : 'One person reviews your evidence. Someone who took no part in that review makes the decision.'}</p>
        </div>
      </>
    ),
    check: (
      <>
        <ul className="mega-links">{described(checkLinks)}</ul>
        <div className="mega-side on-navy">
          <CategoryIcon slug="verify" />
          <p className="mega-title">{ar ? 'التحقق من اعتماد' : 'Verify an accreditation'}</p>
          <p>{ar ? 'أدخل الرقم المرجعي الظاهر على الشهادة أو الدورة.' : 'Enter the reference shown on the certificate or course.'}</p>
          <Lookup lang={lang} id="menu-ref" />
        </div>
      </>
    ),
  };

  return (
    <>
      <button type="button" className="menu-btn" aria-expanded={open} aria-controls="main-nav" onClick={() => { setPanel(undefined); setOpen(!open); }}>
        {open ? (ar ? 'إغلاق' : 'Close') : ar ? 'القائمة' : 'Menu'}
      </button>
      <nav id="main-nav" ref={nav} className="mainnav" data-open={open} aria-label={ar ? 'القائمة الرئيسية' : 'Main'}>
        <ul className="bar">
          {menu.map((m) => {
            if (!m.panel) return <li key={m.href} onPointerEnter={hover(undefined, 120)}>{link(m.href, m.label[lang])}</li>;
            const p = m.panel, on = panel === p;
            return (
              <li key={m.href} onPointerEnter={hover(p, panel ? 130 : 70)} onPointerLeave={hover(undefined, 260)}>
                <button type="button" aria-expanded={on} aria-controls={`mega-${p}`}
                  onClick={(e) => { window.clearTimeout(timer.current); const mouse = e.detail > 0 && wide() && window.matchMedia('(hover: hover)').matches; setPanel(on && !mouse ? undefined : p); }}>
                  {m.label[lang]}
                </button>
                <div className="mega" id={`mega-${p}`} hidden={!on}><div className="wrap">{panels[p]}</div></div>
              </li>
            );
          })}
          <li className="cta" onPointerEnter={hover(undefined, 120)}><Link className="btn" href={`/${lang}/contact?type=quotation`} onClick={shut}>{ar ? 'اطلب عرض سعر' : 'Request a quotation'}</Link></li>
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
