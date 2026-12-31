'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Lang } from '@/lib/i18n';
import { FieldError } from './ActionForm';

/** Keeps the open conversation up to date while it is on screen, and shows its newest message. */
export function ChatLive({ children, last, unread, read, label }: { children: ReactNode; last: string; unread: boolean; read: () => Promise<void>; label: string }) {
  const router = useRouter(); const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [last]);
  useEffect(() => { if (unread && document.visibilityState === 'visible') read().catch(() => {}); }, [unread, last, read]);
  useEffect(() => { const t = setInterval(() => { if (document.visibilityState === 'visible') router.refresh(); }, 10_000); return () => clearInterval(t); }, [router]);
  return <div className="chat-log" ref={box} tabIndex={0} role="log" aria-label={label}>{children}</div>;
}

/** Shown in UK time first and then in the reader's own time. */
export function LocalTime({ iso, lang }: { iso: string; lang: Lang }) {
  const show = (zone?: string) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn-ca-gregory' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZoneName: 'short', timeZone: zone }).format(new Date(iso));
  const [text, set] = useState(() => show('Europe/London')); useEffect(() => set(show()), [iso, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  return <time dateTime={iso}>{text}</time>;
}
/** The time is typed in the person's own time zone and sent as an exact moment. */
export function CallTime({ id, label, hint }: { id: string; label: string; hint: string }) {
  const [v, set] = useState(''); const at = v ? new Date(v) : null;
  return <div className="field"><label htmlFor={id}>{label}</label><span className="hint">{hint}</span><input id={id} name="when" type="datetime-local" value={v} onChange={(e) => set(e.target.value)} /><input type="hidden" name="callAt" value={at && !Number.isNaN(+at) ? at.toISOString() : ''} /><FieldError name="when" /></div>;
}
