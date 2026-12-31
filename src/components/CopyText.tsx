'use client';

import { useState } from 'react';
import type { Lang } from '@/lib/i18n';

export function CopyText({ lang, text, label }: { lang: Lang; text: string; label: string }) {
  const [state, set] = useState<'' | 'ok' | 'no'>('');
  return <div className="copy-code"><textarea readOnly rows={3} dir="ltr" aria-label={label} value={text} onFocus={(e) => e.currentTarget.select()} /><button type="button" className="btn line" onClick={() => { navigator.clipboard.writeText(text).then(() => set('ok'), () => set('no')); }}>{label}</button><span role="status">{state === 'ok' ? (lang === 'ar' ? 'تم النسخ' : 'Copied') : state === 'no' ? (lang === 'ar' ? 'حدد النص وانسخه يدوياً' : 'Select the text and copy it') : ''}</span></div>;
}
