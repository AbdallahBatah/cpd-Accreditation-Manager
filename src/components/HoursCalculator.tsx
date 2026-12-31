'use client';

import { useRef, useState } from 'react';
import { cpdHours } from '@/lib/hours';
import type { Lang } from '@/lib/i18n';

type Row = { id: number; name: string; minutes: string };

export function HoursCalculator({ lang }: { lang: Lang }) {
  const ar = lang === 'ar';
  const next = useRef(3);
  const [rows, setRows] = useState<Row[]>([
    { id: 1, name: ar ? 'محاضرة' : 'Lecture', minutes: '105' },
    { id: 2, name: ar ? 'تطبيق موجّه' : 'Guided practice', minutes: '45' },
  ]);
  const total = rows.map((r) => Math.min(6000, Math.floor(Number(r.minutes) || 0)));
  const hours = cpdHours(total);
  const set = (id: number, patch: Partial<Row>) => setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  return (
    <div className="split lean">
      <div>
        <p role="status"><span className="total">{hours}</span><br />{ar ? 'ساعة CPD تقديرية' : hours === 1 ? 'estimated CPD hour' : 'estimated CPD hours'}</p>
        <p className="muted">{ar ? `من ${total.reduce((a, b) => a + b, 0)} دقيقة تعلّم` : `from ${total.reduce((a, b) => a + b, 0)} learning minutes`}</p>
        <p>{ar ? 'هذا تقدير للتخطيط. يؤكد المقيّم وصاحب القرار الساعات المعتمدة بعد مراجعة أدلتك.' : 'This is an estimate for planning. The approved hours are confirmed after your evidence has been reviewed.'}</p>
      </div>
      <div className="frame"><div className="in">
        {rows.map((r, i) => (
          <div className="calc-row" key={r.id}>
            <div><label className={i ? 'sr' : undefined} htmlFor={`n${r.id}`}>{ar ? 'الجلسة' : 'Session'}</label><input id={`n${r.id}`} value={r.name} maxLength={80} onChange={(e) => set(r.id, { name: e.target.value })} /></div>
            <div><label className={i ? 'sr' : undefined} htmlFor={`m${r.id}`}>{ar ? 'الدقائق' : 'Minutes'}</label><input id={`m${r.id}`} type="number" min={0} max={6000} inputMode="numeric" value={r.minutes} onChange={(e) => set(r.id, { minutes: e.target.value })} /></div>
            <button type="button" aria-label={ar ? `احذف ${r.name || 'الجلسة'}` : `Remove ${r.name || 'session'}`} onClick={() => setRows(rows.filter((v) => v.id !== r.id))}>×</button>
          </div>
        ))}
        <button type="button" className="link-btn" onClick={() => setRows([...rows, { id: next.current++, name: '', minutes: '' }])}>{ar ? 'أضف جلسة' : 'Add a session'}</button>
        <p className="muted" style={{ marginTop: '.8rem' }}>{ar ? 'لا تُدخل الاستراحات أو الوجبات أو التسجيل أو التعارف أو الترويج.' : 'Leave out breaks, meals, registration, networking and promotion.'}</p>
      </div></div>
    </div>
  );
}
