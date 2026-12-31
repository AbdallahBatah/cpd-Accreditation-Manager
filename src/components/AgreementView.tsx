import type { ReactNode } from 'react';
import { type Agreement, agreementText } from '@/lib/agreements';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { stamp } from '@/lib/stamp';
import { Rows } from './ui';

export function AgreementView({ a, lang, company, children }: { a: Agreement; lang: Lang; company: string; children?: ReactNode }) {
  const say = words(lang);
  return <><h1 className="acct-title" dir="auto">{a.title}</h1><p><span className={`status ${a.state === 'signed' ? 'active' : a.state === 'sent' ? 'suspended' : ''}`}>{agreementText[a.state][lang]}</span> <bdi className="muted">{a.number}</bdi></p><p><a className="btn line" href={`/api/agreements/${a.id}`} target="_blank">{say('Open as PDF', 'فتح بصيغة PDF')}</a></p>
    <div className="paper" dir="auto" tabIndex={0} role="region" aria-label={say('Text of the agreement', 'نص الاتفاقية')}>{a.body}</div>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {a.state !== 'sent' && <div className="block"><h2>{a.state === 'signed' ? say('Signature', 'التوقيع') : say('Answer', 'الرد')}</h2>{a.signature && <img className="pen" src={`data:image/png;base64,${a.signature.toString('base64')}`} alt={say('Drawn signature', 'التوقيع المرسوم')} />}<Rows tight rows={([[say('Name', 'الاسم'), a.signedName], [say('Position', 'المنصب'), a.signedRole], [say('Company', 'الشركة'), company], [say('Time', 'الوقت'), a.closedAt && stamp(a.closedAt, lang)], [say('Reason', 'السبب'), a.reason], [say('Fingerprint of the text', 'بصمة النص'), <code key="f" className="long">{a.fingerprint}</code>]] as [string, ReactNode][]).filter(([, v]) => v)} /></div>}{children}</>;
}
