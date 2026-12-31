import type { Lang } from '@/lib/i18n';
import { words } from '@/lib/form';
import { ACCEPT } from '@/lib/file-types';
import { certificateStatusText, type Certificate } from '@/lib/certificates';
import { paymentText, stageText, type Provider } from '@/lib/providers';
import { day } from './RecordResult';

export const StageTag = ({ p, lang }: { p: Provider; lang: Lang }) => <span className={`status ${p.stage === 'accredited' ? 'active' : p.stage === 'suspended' || p.stage === 'rejected' ? '' : 'plainly'}`}>{stageText[p.stage][lang]}</span>;
export const PaymentTag = ({ p, lang }: { p: Provider; lang: Lang }) => <span className={`status ${p.payment === 'paid' ? 'active' : ''}`}>{paymentText[p.payment][lang]}</span>;
export const ActiveTag = ({ p, lang }: { p: Provider; lang: Lang }) => <span className={`status ${p.active ? 'active' : ''}`}>{p.active ? words(lang)('Active', 'نشط') : words(lang)('Not active', 'غير نشط')}</span>;

const outcomes: Record<string, [string, string]> = {
  ok: ['Saved.', 'تم الحفظ.'], waiting: ['Received. It will appear on certificates once we have approved it.', 'استلمنا الشعار، وسيظهر على الشهادات بعد أن نوافق عليه.'],
  size: ['The file is too large.', 'حجم الملف أكبر من المسموح.'], type: ['This kind of file is not accepted.', 'نوع الملف غير مقبول.'], none: ['Choose a file first.', 'اختر ملفاً أولاً.'],
  slow: ['Too many files in a short time. Try again in an hour.', 'ملفات كثيرة في وقت قصير. حاول بعد ساعة.'], infected: ['The file did not pass the safety check, so it was not kept.', 'لم يجتز الملف فحص السلامة، فلم نحتفظ به.'],
  failed: ['The file was not saved. Please try again.', 'لم يُحفظ الملف. حاول مرة أخرى.'],
};
export const UploadNote = ({ result, lang }: { result: string; lang: Lang }) => { const t = outcomes[result]; return t ? <p id="files" className={`notice ${result === 'ok' || result === 'waiting' ? 'good' : 'bad'}`} role="status">{t[lang === 'ar' ? 1 : 0]}</p> : null; };

/** An ordinary form, because files are sent to an address of their own. */
export function UploadForm({ lang, kind, provider, titled, submit }: { lang: Lang; kind: 'logo' | 'agreement' | 'resource'; provider?: string; titled?: boolean; submit: string }) {
  const say = words(lang); const optional = <span className="muted" style={{ fontWeight: 400 }}> {say('(optional)', '(اختياري)')}</span>;
  return (
    <form method="post" encType="multipart/form-data" action={`/api/provider-files?lang=${lang}&kind=${kind}${provider ? `&provider=${provider}` : ''}`}>
      {titled && <div className="pair"><div className="field"><label htmlFor={`${kind}-t`}>{say('Title', 'العنوان')}</label><input id={`${kind}-t`} name="title" required maxLength={200} dir="auto" /></div>
        {kind === 'resource' && <div className="field"><label htmlFor={`${kind}-ta`}>{say('Title in Arabic', 'العنوان بالعربية')}{optional}</label><input id={`${kind}-ta`} name="titleAr" maxLength={200} dir="rtl" /></div>}</div>}
      {kind === 'resource' && <div className="field"><label htmlFor="res-d">{say('What it is for', 'الغرض منه')}{optional}</label><input id="res-d" name="description" maxLength={500} dir="auto" /></div>}
      <div className="field"><label htmlFor={`${kind}-f`}>{say('File', 'الملف')}</label><span className="hint">{kind === 'logo' ? say('PNG or JPG, up to 2 MB', 'صورة PNG أو JPG حتى 2 م.ب') : say('PDF, Office or image, up to 10 MB', 'ملف PDF أو Office أو صورة حتى 10 م.ب')}</span>
        <input id={`${kind}-f`} name="file" type="file" required accept={kind === 'logo' ? '.png,.jpg,.jpeg' : ACCEPT} /></div>
      <button className="btn line">{submit}</button>
    </form>
  );
}

export function CertificateTable({ lang, rows, staff }: { lang: Lang; rows: Certificate[]; staff?: boolean }) {
  const say = words(lang);
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label={say('Certificates', 'الشهادات')}><table>
      <thead><tr><th>{say('Name', 'الاسم')}</th><th>{say('Course', 'الدورة')}</th><th>{say('Hours', 'الساعات')}</th><th>{say('Completed', 'تاريخ الإكمال')}</th><th>{say('Status', 'الحالة')}</th><th>{say('Certificate', 'الشهادة')}</th></tr></thead>
      <tbody>{rows.map((c) => <tr key={c.id}>
        <td><b>{staff ? <a href={`/${lang}/staff/certificates/${c.id}`}><bdi>{c.learner}</bdi></a> : <bdi>{c.learner}</bdi>}</b><br /><bdi className="muted">{c.number}</bdi></td>
        <td><bdi>{c.title}</bdi>{staff && <><br /><bdi className="muted">{c.provider}</bdi></>}</td><td>{c.hours ? Number(c.hours) : ''}</td><td>{day(c.completedOn, lang)}</td>
        <td><span className={`status ${c.status === 'issued' ? 'active' : ''}`}>{certificateStatusText[c.status][lang]}</span>{staff && !c.paid && <><br /><b>{say('Not paid', 'غير مدفوعة')}</b></>}</td>
        <td><span className="cell-links">{c.status === 'issued' && <a href={`/api/certificates/${c.number}`} download>PDF</a>}<a href={`/${lang}/verify/${c.number}`} target="_blank">{say('Public page', 'صفحة التحقق')}</a></span></td>
      </tr>)}</tbody>
    </table></div>
  );
}
