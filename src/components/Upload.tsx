'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ACCEPT, MAX_FILE } from '@/lib/file-types';
import type { Lang } from '@/lib/i18n';
import { uploadText } from '@/lib/upload-text';

/** Sends files as soon as they are chosen. Without JavaScript it is an ordinary form. */
export function Upload({ lang, activity, item, label, about, before }: { lang: Lang; activity: string; item: string; label: string; about: string; before?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(before ? { ok: before === 'ok', text: (uploadText[before] ?? uploadText.failed)[lang] } : null);
  const url = `/api/evidence?${new URLSearchParams({ lang, activity, item })}`;
  const send = async (input: HTMLInputElement) => {
    const files = [...(input.files ?? [])];
    setNote(null);
    const problems: string[] = [];
    for (const f of files) {
      setBusy(f.name);
      let result = 'failed';
      if (f.size > MAX_FILE) result = 'size';
      else try {
        const d = new FormData(); d.append('file', f);
        const r = await fetch(url, { method: 'POST', body: d, headers: { accept: 'application/json' } });
        result = (await r.json()).result;
      } catch { /* reported below */ }
      if (result !== 'ok') problems.push(`${f.name}: ${(uploadText[result] ?? uploadText.failed)[lang]}`);
    }
    input.value = '';
    setBusy('');
    setNote(problems.length ? { ok: false, text: problems.join('\n') } : files.length ? { ok: true, text: uploadText.ok[lang] } : null);
    router.refresh();
  };
  const id = `file-${item}`;
  return (
    <form action={url} method="post" encType="multipart/form-data" className="upload">
      <input id={id} name="file" type="file" accept={ACCEPT} multiple disabled={!!busy} aria-describedby={`${id}-n`} onChange={(e) => send(e.currentTarget)} />
      <label htmlFor={id} className="btn line">{label}<span className="sr"> {about}</span></label>
      <noscript><button className="btn">{lang === 'ar' ? 'رفع' : 'Upload'}</button></noscript>
      <p id={`${id}-n`} role="status" className={note && !note.ok ? 'err' : undefined} style={{ whiteSpace: 'pre-line' }}>{busy ? <>{lang === 'ar' ? 'جارٍ الرفع: ' : 'Uploading: '}<bdi>{busy}</bdi></> : note?.text}</p>
    </form>
  );
}
