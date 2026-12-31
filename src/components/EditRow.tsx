'use client';

import { type ReactNode, useEffect, useState } from 'react';
import type { FormState } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { ActionForm } from './ActionForm';

/** One piece of information with its own Save button. */
export function EditRow({ lang, label, value, now, action, children }: { lang: Lang; label: string; value?: ReactNode; /** Changes when the saved value changes. */ now: string; action: (s: FormState, d: FormData) => Promise<FormState>; children: ReactNode }) {
  const ar = lang === 'ar'; const [open, setOpen] = useState(false), [done, setDone] = useState(false);
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(false), 4000); return () => clearTimeout(t); }, [done]);
  return (
    <details className="edit-row" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary><span className="what">{label}</span><span className="now">{value || <span className="muted">{ar ? 'غير مسجل' : 'Not set'}</span>}</span><span className="do" role={done ? 'status' : undefined}>{done ? (ar ? 'تم الحفظ' : 'Saved') : open ? (ar ? 'إغلاق' : 'Close') : (ar ? 'تعديل' : 'Edit')}</span></summary>
      <ActionForm lang={lang} action={action} submit={ar ? 'حفظ' : 'Save'} busy="…" onOk={() => { setOpen(false); setDone(true); }}><div key={now}>{children}</div></ActionForm>
    </details>
  );
}
