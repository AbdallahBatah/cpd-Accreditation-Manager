import { removeSignature } from '@/actions/signatures';
import { EmailCertificate } from './EmailCertificate';
import { SortTh, type SortBy } from './SortHead';
import type { Lang } from '@/lib/i18n';
import { words } from '@/lib/form';
import { ACCEPT } from '@/lib/file-types';
import { certificateStatusText, type Certificate } from '@/lib/certificates';
import { paymentText, RENEW_DAYS, stageText, today, type Provider } from '@/lib/providers';
import { ActionForm } from './ActionForm';
import { day } from './RecordResult';

export const StageTag = ({ p, lang }: { p: Provider; lang: Lang }) => <span className={`status ${p.stage === 'accredited' ? 'active' : p.stage === 'suspended' || p.stage === 'rejected' ? '' : 'plainly'}`}>{stageText[p.stage][lang]}</span>;
export const PaymentTag = ({ p, lang }: { p: Provider; lang: Lang }) => <span className={`status ${p.payment === 'paid' ? 'active' : ''}`}>{paymentText[p.payment][lang]}</span>;
export const ActiveTag = ({ p, lang }: { p: Provider; lang: Lang }) => <span className={`status ${p.active ? 'active' : ''}`}>{p.active ? words(lang)('Active', 'نشط') : words(lang)('Not active', 'غير نشط')}</span>;

/** Who the company is, at a glance: logo, name, number, status and the date its accreditation ends. */
export function CompanyHead({ p, lang, logo, title, children }: { p: Provider; lang: Lang; logo?: string; title?: string; children?: React.ReactNode }) {
  const say = words(lang); const name = (lang === 'ar' && p.nameAr) || p.name; const until = p.accreditedUntil; const left = until ? Math.round((Date.parse(until) - Date.parse(today())) / 86_400_000) : null;
  return (
    <header className="company">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <div className="company-logo">{logo ? <img src={`/api/provider-files/${logo}`} alt={say(`Logo of ${name}`, `شعار ${name}`)} /> : <span aria-hidden="true">{[...name][0]}</span>}</div>
      <div><h1 className="acct-title"><bdi>{name}</bdi></h1>{title && <p className="muted">{title}</p>}{p.number && <p>{say('Accreditation number ', 'رقم الاعتماد ')}<b><bdi>{p.number}</bdi></b></p>}
        <p className="tags plain"><StageTag p={p} lang={lang} /> <ActiveTag p={p} lang={lang} />{!['applied', 'rejected'].includes(p.stage) && <PaymentTag p={p} lang={lang} />}</p>{children}</div>
      <div className={`company-end${left !== null && left <= RENEW_DAYS ? ' soon' : ''}`}><span>{left !== null && left < 0 ? say('Accreditation ended', 'انتهى الاعتماد') : say('Accreditation ends', 'ينتهي الاعتماد')}</span><b>{until ? day(until, lang) : say('Not set', 'غير محدد')}</b>{p.accreditedOn && <span>{say('Started ', 'بدأ ')}{day(p.accreditedOn, lang)}</span>}{left !== null && left >= 0 && <span>{say(`${left} days left`, `الأيام المتبقية: ${left}`)}</span>}</div>
    </header>
  );
}

const outcomes: Record<string, [string, string]> = {
  ok: ['Saved.', 'تم الحفظ.'], waiting: ['Received. It will appear on certificates once we have approved it.', 'استلمنا الشعار، وسيظهر على الشهادات بعد أن نوافق عليه.'],
  size: ['The file is too large.', 'حجم الملف أكبر من المسموح.'], type: ['This kind of file is not accepted.', 'نوع الملف غير مقبول.'], none: ['Choose a file first.', 'اختر ملفاً أولاً.'],
  count: ['Too many files, or more than 25 MB together. Send them in smaller groups.', 'عدد الملفات كبير أو مجموعها أكثر من 25 م.ب. أرسلها على دفعات أصغر.'],
  slow: ['Too many files in a short time. Try again in an hour.', 'ملفات كثيرة في وقت قصير. حاول بعد ساعة.'], infected: ['The file did not pass the safety check, so it was not kept.', 'لم يجتز الملف فحص السلامة، فلم نحتفظ به.'],
  name: ['Write the name with Arabic or English letters.', 'اكتب الاسم بأحرف عربية أو إنجليزية.'], ink: ['We could not find a signature in this picture. Use dark ink on white paper.', 'لم نجد توقيعاً في الصورة. استخدم حبراً داكناً على ورقة بيضاء.'], many: ['You can keep up to 20 signatures. Remove one first.', 'يمكنك حفظ 20 توقيعاً. أزل واحداً أولاً.'],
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

export type Signature = { id: string; providerId: string; name: string; role: string | null; drawn: boolean };
/** The signatures kept for one provider, with a form to add another. */
export function Signatures({ lang, list, provider, manage }: { lang: Lang; list: Signature[]; provider?: string; manage: boolean }) {
  const say = words(lang); const optional = <span className="muted" style={{ fontWeight: 400 }}> {say('(optional)', '(اختياري)')}</span>;
  return (
    <div className="stack">
      {list.length > 0 && <ul className="plain-list">{list.map((s) => <li key={s.id}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {s.drawn && <img className="pen" src={`/api/provider-signatures/${s.id}`} alt={say(`Signature of ${s.name}`, `توقيع ${s.name}`)} />}
        <b><bdi>{s.name}</bdi></b>{s.role && <span className="muted"> <bdi>{s.role}</bdi></span>}{!s.drawn && <span className="muted"> {say('(empty line to sign by hand)', '(سطر فارغ للتوقيع باليد)')}</span>}
        {manage && <ActionForm compact lang={lang} action={removeSignature.bind(null, lang, s.id)} submit={say('Remove', 'إزالة')} busy="…" className="link-btn" />}</li>)}</ul>}
      {manage && <form method="post" encType="multipart/form-data" action={`/api/provider-files?lang=${lang}&kind=signature${provider ? `&provider=${provider}` : ''}`}>
        <div className="pair"><div className="field"><label htmlFor="sig-n">{say('Name of the person who signs', 'اسم صاحب التوقيع')}</label><input id="sig-n" name="name" required minLength={2} maxLength={45} dir="auto" autoComplete="off" /></div>
          <div className="field"><label htmlFor="sig-r">{say('Role', 'الصفة')}{optional}</label><input id="sig-r" name="role" maxLength={45} dir="auto" autoComplete="off" /></div></div>
        <div className="field"><label htmlFor="sig-f">{say('Picture of the signature', 'صورة التوقيع')}{optional}</label><span className="hint">{say('PNG or JPG up to 2 MB, dark ink on white paper. Without a picture, the certificate has a line to sign by hand.', 'صورة PNG أو JPG حتى 2 م.ب، بحبر داكن على ورقة بيضاء. ومن دون صورة يظهر سطر للتوقيع باليد.')}</span>
          <input id="sig-f" name="file" type="file" accept=".png,.jpg,.jpeg" /></div>
        <button className="btn line">{say('Add signature', 'إضافة التوقيع')}</button>
      </form>}
    </div>
  );
}

export function CertificateTable({ lang, rows, staff, by, mail }: { lang: Lang; rows: Certificate[]; staff?: boolean; by?: SortBy; /** Whether this person may email certificates to learners. */ mail?: boolean }) {
  const say = words(lang);
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label={say('Certificates', 'الشهادات')}><table>
      <thead><tr><SortTh by={by} col="learner">{say('Name', 'الاسم')}</SortTh><SortTh by={by} col="course">{say('Course', 'الدورة')}</SortTh>{staff && <SortTh by={by} col="provider">{say('Provider', 'المزوّد')}</SortTh>}<SortTh by={by} col="hours">{say('Hours', 'الساعات')}</SortTh><SortTh by={by} col="started">{say('Started', 'البدء')}</SortTh><SortTh by={by} col="completed">{say('Finished', 'الانتهاء')}</SortTh><SortTh by={by} col="issued">{say('Issued', 'الإصدار')}</SortTh><SortTh by={by} col="status">{say('Status', 'الحالة')}</SortTh><th>{say('Certificate', 'الشهادة')}</th></tr></thead>
      <tbody>{rows.map((c) => <tr key={c.id}>
        <td><b>{staff ? <a href={`/${lang}/staff/certificates/${c.id}`}><bdi>{c.learner}</bdi></a> : <bdi>{c.learner}</bdi>}</b><br /><bdi className="muted">{c.number}</bdi></td>
        <td><bdi>{c.title}</bdi></td>{staff && <td><bdi>{c.provider}</bdi></td>}<td>{c.hours ? Number(c.hours) : ''}{c.days && <><br /><span className="muted">{say(`${c.days} days`, `${c.days} يوم`)}</span></>}</td><td>{c.startedOn ? day(c.startedOn, lang) : ''}</td><td>{day(c.completedOn, lang)}</td><td>{day(c.issuedOn, lang)}</td>
        <td><span className={`status ${c.status === 'issued' ? 'active' : ''}`}>{certificateStatusText[c.status][lang]}</span>{staff && !c.paid && <><br /><b>{say('Not paid', 'غير مدفوعة')}</b></>}</td>
        <td><span className="cell-links">{c.status === 'issued' && <a href={`/api/certificates/${c.number}`} download>PDF</a>}<a href={`/${lang}/verify/${c.number}`} target="_blank">{say('Public page', 'صفحة التحقق')}</a></span>{mail && c.status === 'issued' && <details className="sure"><summary>{c.emailedAt ? say('Emailed. Send again', 'أُرسلت. إعادة الإرسال') : say('Email', 'إرسال بالبريد')}</summary><EmailCertificate lang={lang} id={c.id} email={c.learnerEmail} ready /></details>}</td>
      </tr>)}</tbody>
    </table></div>
  );
}
