'use client';

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type SelectHTMLAttributes } from 'react';

/** Letters are compared without accents, so أحمد is found by typing احمد. */
const plain = (v: string) => v.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660));
const MOST = 100;
const never = () => () => {};

type Props = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children' | 'multiple'> & { id: string; options: [string, string][]; empty?: string };
/**
 * A drop-down list with a search box. The ordinary list stays underneath: it holds the value for the form,
 * and it is what people see if the page's scripts have not loaded.
 */
export function Picker({ id, options, empty, ...props }: Props) {
  const ready = useSyncExternalStore(never, () => true, () => false);
  const ar = useSyncExternalStore(never, () => document.documentElement.lang === 'ar', () => false); const say = (en: string, arabic: string) => (ar ? arabic : en);
  const all = useMemo(() => (empty !== undefined ? [['', empty] as [string, string], ...options] : options), [options, empty]);
  const [value, setValue] = useState(String(props.value ?? props.defaultValue ?? all[0]?.[0] ?? '')); const [open, setOpen] = useState(false); const [q, setQ] = useState(''); const [at, setAt] = useState(0);
  const select = useRef<HTMLSelectElement>(null), button = useRef<HTMLButtonElement>(null), search = useRef<HTMLInputElement>(null), list = useRef<HTMLUListElement>(null); const listId = useId();
  // The form can change the list by itself, for example when it is cleared after saving.
  useEffect(() => { const v = select.current?.value; if (v !== undefined && v !== value) setValue(v); });
  useEffect(() => { const f = select.current?.form; const again = () => setTimeout(() => setValue(select.current?.value ?? '')); f?.addEventListener('reset', again); return () => f?.removeEventListener('reset', again); }, []);
  const index = useMemo(() => all.map(([, l]) => plain(l)), [all]);
  const found = useMemo(() => { const parts = plain(q).split(/\s+/).filter(Boolean); return parts.length ? all.filter((_, i) => parts.every((p) => index[i].includes(p))) : all; }, [q, all, index]);
  const shown = found.slice(0, MOST);
  useEffect(() => { if (open) search.current?.focus({ preventScroll: true }); }, [open]);
  useEffect(() => { if (open) list.current?.children[at]?.scrollIntoView({ block: 'nearest' }); }, [open, at, q]);
  const show = (typed = '') => { setQ(typed); setAt(typed ? 0 : Math.min(MOST - 1, Math.max(0, all.findIndex(([v]) => v === value)))); setOpen(true); };
  const close = (back = true) => { setOpen(false); if (back) button.current?.focus(); };
  const choose = (v: string) => { const s = select.current; if (s && s.value !== v) { s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); setValue(v); } close(); };
  const label = all.find(([v]) => v === value)?.[1] ?? '';
  return (
    <div className="picker" data-ready={ready || undefined} onBlur={(e) => { if (open && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <select ref={select} {...props} id={ready ? undefined : id} tabIndex={ready ? -1 : undefined} aria-hidden={ready || undefined} onFocus={() => { if (ready) button.current?.focus(); }}>
        {all.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      {ready && <button ref={button} type="button" id={id} className="picker-btn" disabled={props.disabled} role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} aria-invalid={props['aria-invalid']} aria-describedby={props['aria-describedby']}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => { if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); show(); } else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); show(e.key); } }}><span dir="auto">{label}</span></button>}
      {open && <div className="picker-box">
        <input ref={search} type="search" value={q} placeholder={say('Search', 'بحث')} aria-label={say('Search this list', 'ابحث في القائمة')} role="combobox" aria-expanded="true" aria-controls={listId} aria-autocomplete="list" aria-activedescendant={shown[at] ? `${listId}-${at}` : undefined} dir="auto" autoComplete="off" spellCheck={false}
          // Typing here is not a change to the form around it.
          onChange={(e) => { e.stopPropagation(); setQ(e.target.value); setAt(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(shown.length - 1, at + 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(0, at - 1)); }
            else if (e.key === 'Enter') { e.preventDefault(); if (shown[at]) choose(shown[at][0]); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === 'Tab') setOpen(false);
          }} />
        <ul ref={list} id={listId} role="listbox" aria-label={say('Choices', 'الخيارات')}>{shown.map(([v, l], i) => <li key={v} id={`${listId}-${i}`} role="option" aria-selected={v === value} className={i === at ? 'at' : undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(v)}><span dir="auto">{l}</span></li>)}</ul>
        <p role="status">{!found.length ? say('Nothing found', 'لا توجد نتائج') : found.length > MOST ? say(`The first ${MOST} of ${found.length}. Type to narrow the list.`, `أول ${MOST} من ${found.length}. اكتب لتضييق القائمة.`) : ''}</p>
      </div>}
    </div>
  );
}
