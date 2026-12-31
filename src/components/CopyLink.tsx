'use client';

import { useState } from 'react';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';

/** A lasting link that can be passed to anyone, unlike the one-use links in ShareLink. */
export function CopyLink({ lang, url, message }: { lang: Lang; url: string; message: string }) {
  const say = words(lang); const [done, setDone] = useState(false);
  return (
    <div className="share">
      <input id="referral-url" readOnly dir="ltr" value={url} aria-label={say('Referral link', 'رابط الإحالة')} onFocus={(e) => e.currentTarget.select()} />
      <div className="share-ways">
        <button type="button" className="btn line" onClick={async () => { try { await navigator.clipboard.writeText(url); setDone(true); } catch { (document.getElementById('referral-url') as HTMLInputElement | null)?.select(); } }}>{done ? say('Copied', 'تم النسخ') : say('Copy link', 'نسخ الرابط')}</button>
        <a className="btn line" href={`https://wa.me/?text=${encodeURIComponent(`${message}\n${url}`)}`} target="_blank" rel="noreferrer">{say('Send by WhatsApp', 'إرسال عبر واتساب')}</a>
      </div>
    </div>
  );
}
