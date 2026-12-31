import type { Certificate } from '@/lib/certificates';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { site } from '@/lib/site';

type Card = Pick<Certificate, 'title' | 'provider' | 'issuedOn' | 'number'>;
/** Opens LinkedIn with the details filled in. The person checks and saves them there. */
export const linkedIn = (c: Card) => `https://www.linkedin.com/profile/add?${new URLSearchParams({ startTask: 'CERTIFICATION_NAME', name: `${c.title} (CPD accredited by International CPD)`, organizationName: c.provider, issueYear: c.issuedOn.slice(0, 4), issueMonth: String(Number(c.issuedOn.slice(5, 7))), certUrl: `${site.url}/en/verify/${c.number}`, certId: c.number })}`;
export const LinkedInButton = ({ c, lang, className = 'btn line' }: { c: Card; lang: Lang; className?: string }) => <a className={className} href={linkedIn(c)} target="_blank" rel="noreferrer">{words(lang)('Add to LinkedIn', 'إضافة إلى LinkedIn')}</a>;
export const Stars = ({ n, lang }: { n: number | null; lang: Lang }) => (n === null ? null : <span className="stars" role="img" aria-label={words(lang)(`${n} out of 5`, `${n} من 5`)}>{'★'.repeat(Math.round(n))}<i>{'★'.repeat(5 - Math.round(n))}</i></span>);

/** Five radio buttons drawn as stars, so they work with a keyboard and a screen reader. */
export function StarField({ name, label, lang, optional }: { name: string; label: string; lang: Lang; optional?: boolean }) {
  const say = words(lang);
  return <fieldset className="rate"><legend>{label}{optional && <span className="muted"> {say('(optional)', '(اختياري)')}</span>}</legend><div>{[5, 4, 3, 2, 1].map((n) => <span key={n}><input type="radio" name={name} id={`${name}-${n}`} value={n} /><label htmlFor={`${name}-${n}`}><span className="sr-only">{say(`${n} out of 5`, `${n} من 5`)}</span><span aria-hidden="true">★</span></label></span>)}</div></fieldset>;
}
