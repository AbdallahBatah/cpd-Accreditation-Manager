'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Service } from '@/content/services';
import type { Lang } from '@/lib/i18n';

export function Explorer({ lang, services }: { lang: Lang; services: Service[] }) {
  const [open, setOpen] = useState(services[0].slug);
  const ar = lang === 'ar';
  return (
    <ul className="explorer">
      {services.map((s) => (
        <li key={s.slug}>
          <button type="button" className="pick" aria-expanded={open === s.slug} aria-controls={`p-${s.slug}`} onClick={() => setOpen(s.slug)}>
            {s.name[lang]}
          </button>
          <div className="panel frame" id={`p-${s.slug}`} hidden={open !== s.slug}>
            <div className="in">
              <h3>{s.name[lang]}</h3>
              <p style={{ marginTop: '.6rem' }}>{s.summary[lang]}</p>
              <h4 style={{ margin: '1.5rem 0 .8rem' }}>{ar ? 'ما ننظر إليه' : 'What we look at'}</h4>
              <ul className="stars">{s.criteria.map((c) => <li key={c.en}>{c[lang]}</li>)}</ul>
              <p style={{ marginTop: '1.6rem' }}><Link href={`/${lang}/accreditation/${s.slug}`}>{ar ? `تفاصيل: ${s.name.ar}` : `Read about ${s.name.en.charAt(0).toLowerCase()}${s.name.en.slice(1)}`}</Link></p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
