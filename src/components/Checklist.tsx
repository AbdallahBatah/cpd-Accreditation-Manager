'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Service } from '@/content/services';
import type { Lang } from '@/lib/i18n';

export function Checklist({ lang, services, initial }: { lang: Lang; services: Service[]; initial: string }) {
  const [slug, setSlug] = useState(initial);
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const ar = lang === 'ar';
  const s = services.find((v) => v.slug === slug) ?? services[0];
  const id = (i: number) => `${s.slug}-${i}`;
  const done = s.evidence.filter((_, i) => ticked[id(i)]).length;
  return (
    <div className="split lean">
      <div>
        <div className="field no-print">
          <label htmlFor="cat">{ar ? 'فئة الاعتماد' : 'Accreditation category'}</label>
          <select id="cat" value={s.slug} onChange={(e) => setSlug(e.target.value)}>
            {services.map((v) => <option key={v.slug} value={v.slug}>{v.name[lang]}</option>)}
          </select>
        </div>
        <p>{ar
          ? 'القائمة للمساعدة في التحضير فقط. لا تعطي نتيجة ولا تتنبأ بالقرار، واختياراتك لا تُرسل إلينا.'
          : 'This list helps you prepare. It gives no score and does not predict a decision. Your ticks are not sent to us.'}</p>
        <div className="actions no-print"><Link className="btn" href={`/${lang}/contact?type=quotation&service=${s.slug}`}>{ar ? 'اطلب عرض سعر لهذه الفئة' : 'Get a quotation for this category'}</Link><button type="button" className="btn line" onClick={() => window.print()}>{ar ? 'اطبع القائمة' : 'Print the list'}</button></div>
      </div>
      <div className="frame"><div className="in">
        <h2 style={{ fontSize: '1.4rem' }}>{s.name[lang]}</h2>
        <p role="status">{ar ? `جهّزت ${done} من ${s.evidence.length}` : `${done} of ${s.evidence.length} ready`}</p>
        <div className="meter" aria-hidden="true"><span style={{ width: `${(done / s.evidence.length) * 100}%` }} /></div>
        <ul className="ticks">{s.evidence.map((e, i) => (
          <li key={id(i)}><label className="check"><input type="checkbox" checked={!!ticked[id(i)]} onChange={(ev) => setTicked({ ...ticked, [id(i)]: ev.target.checked })} /><span>{e[lang]}</span></label></li>
        ))}</ul>
      </div></div>
    </div>
  );
}
