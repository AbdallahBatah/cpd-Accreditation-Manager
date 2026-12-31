'use client';

import { useState } from 'react';
import { words, type SharedLink } from '@/lib/form';
import type { Lang } from '@/lib/i18n';

/** A one-use link, shown once to the member of staff who made it. */
export function ShareLink({ lang, link }: { lang: Lang; link: SharedLink }) {
  const say = words(lang);
  const [copied, setCopied] = useState<'link' | 'message' | 'by-hand'>();
  const copy = async (what: 'link' | 'message') => {
    try { await navigator.clipboard.writeText(what === 'link' ? link.url : link.message); setCopied(what); }
    catch { (document.getElementById('share-url') as HTMLInputElement | null)?.select(); setCopied('by-hand'); }
  };
  return (
    <div className="share">
      <h3>{say('Link for ', 'رابط ')}<bdi>{link.name}</bdi></h3>
      <p>{link.days === 1 ? say('It works once, within 24 hours. Copy it now: it is not shown again.', 'يعمل مرة واحدة خلال 24 ساعة. انسخه الآن، فلن يظهر مرة أخرى.') : say(`It works once, within ${link.days} days. Copy it now: it is not shown again.`, `يعمل مرة واحدة خلال ${link.days} أيام. انسخه الآن، فلن يظهر مرة أخرى.`)}</p>
      <input id="share-url" readOnly dir="ltr" value={link.url} aria-label={say('Link', 'الرابط')} onFocus={(e) => e.currentTarget.select()} />
      <div className="share-ways">
        <button type="button" className="btn" onClick={() => copy('link')}>{copied === 'link' ? say('Copied', 'تم النسخ') : say('Copy link', 'نسخ الرابط')}</button>
        <a className="btn line" href={`https://wa.me/?text=${encodeURIComponent(link.message)}`} target="_blank" rel="noreferrer">{say('Send by WhatsApp', 'إرسال عبر واتساب')}</a>
        <a className="btn line" href={`mailto:${encodeURIComponent(link.email)}?subject=${encodeURIComponent(link.subject)}&body=${encodeURIComponent(link.message)}`}>{say('Write an email', 'إرسال بالبريد')}</a>
        <button type="button" className="link-btn" onClick={() => copy('message')}>{copied === 'message' ? say('Message copied', 'نُسخت الرسالة') : say('Copy with a message', 'نسخ مع رسالة')}</button>
      </div>
      <p className="muted" role="status">{copied === 'by-hand' ? say('Your browser did not allow copying. The link is selected: press Ctrl+C.', 'لم يسمح المتصفح بالنسخ. الرابط محدد، فاضغط Ctrl+C.')
        : link.emailed ? say('We have also emailed it to them.', 'أرسلناه إليه بالبريد أيضاً.') : link.emailed === false ? say('We tried to email it too, but that failed.', 'حاولنا إرساله بالبريد أيضاً، لكن الإرسال فشل.') : ''}</p>
    </div>
  );
}
