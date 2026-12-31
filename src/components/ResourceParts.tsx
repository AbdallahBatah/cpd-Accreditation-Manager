import { saveResource } from '@/actions/resources';
import { audienceKeys, audienceText, sectionKeys, sectionText, useKeys, useText } from '@/content/resource-list';
import { ACCEPT } from '@/lib/file-types';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import type { Resource } from '@/lib/resources';
import { ActionForm, AreaField, Field, SelectField, Tick } from './ActionForm';

export const nameOf = (r: { title: string; titleAr: string | null }, lang: Lang) => (lang === 'ar' && r.titleAr) || r.title;
export const aboutOf = (r: Resource, lang: Lang) => (lang === 'ar' && r.descriptionAr) || r.description;

export function ResourceForm({ lang, r }: { lang: Lang; r?: Resource }) {
  const say = words(lang); const optional = say('(optional)', '(اختياري)');
  return <ActionForm lang={lang} action={saveResource.bind(null, lang, r?.id ?? null)} submit={r ? say('Save', 'حفظ') : say('Add', 'إضافة')} busy="…">
    <div className="pair"><Field name="title" label={say('Title', 'العنوان')} defaultValue={r?.title} maxLength={200} dir="auto" autoComplete="off" /><Field name="titleAr" label={say('Title in Arabic', 'العنوان بالعربية')} optional={optional} defaultValue={r?.titleAr ?? ''} maxLength={200} dir="rtl" autoComplete="off" /></div>
    <div className="pair"><AreaField name="description" label={say('Description', 'الوصف')} optional={optional} defaultValue={r?.description ?? ''} maxLength={500} rows={2} /><AreaField name="descriptionAr" label={say('Description in Arabic', 'الوصف بالعربية')} optional={optional} defaultValue={r?.descriptionAr ?? ''} maxLength={500} rows={2} /></div>
    <div className="pair"><SelectField name="section" label={say('Section', 'القسم')} options={sectionKeys.map((k) => [k, sectionText[k][lang]])} defaultValue={r?.section ?? 'general'} /><SelectField name="use" label={say('Type', 'النوع')} options={useKeys.map((k) => [k, useText[k][lang]])} defaultValue={r?.use ?? 'read'} /></div>
    <div className="pair"><SelectField name="audience" label={say('Who sees it', 'من يراه')} options={audienceKeys.map((k) => [k, audienceText[k][lang]])} defaultValue={r?.audience ?? 'staff'} /><Field name="code" label={say('Document code', 'رمز المستند')} hint={say('Such as F025-01. Files with this code in their name find it.', 'مثل F025-01. يُربط به الملف الذي يحمل الرمز في اسمه.')} optional={optional} defaultValue={r?.code ?? ''} maxLength={20} dir="ltr" autoComplete="off" /></div>
    <Tick name="required" defaultChecked={r?.required}>{say('Required from every provider who sees it', 'إلزامي لكل مزوّد يراه')}</Tick><div className="gap" /></ActionForm>;
}
/** A plain upload: works without scripts. */
export function FileForm({ lang, id, side, many, client, submit }: { lang: Lang; id?: string; side?: 'en' | 'ar'; many?: boolean; client?: boolean; submit: string }) {
  const say = words(lang); const at = `rf-${id?.slice(0, 8) ?? 'all'}-${side ?? ''}`;
  return <form className="compact" method="post" encType="multipart/form-data" action={`/api/resources?${new URLSearchParams({ lang, ...(id && { id }), ...(side && { side }) })}`}><div className="field"><label htmlFor={at}>{many ? say('Files', 'الملفات') : say('File', 'الملف')}</label><span className="hint">{many ? say('Up to 80 files, 25 MB together', 'حتى 80 ملفاً مجموعها 25 م.ب') : client ? say('PDF, Word, Excel or image, up to 10 MB', 'ملف PDF أو Word أو Excel أو صورة حتى 10 م.ب') : say('PDF, Office or image, up to 10 MB', 'ملف PDF أو Office أو صورة حتى 10 م.ب')}</span><input id={at} name="file" type="file" required multiple={many} accept={client ? '.pdf,.docx,.xlsx,.png,.jpg,.jpeg' : ACCEPT} /></div><button className="btn line">{submit}</button></form>;
}
