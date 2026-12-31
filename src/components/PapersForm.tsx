import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';

/** Documents for one course request, from the provider or from staff. */
export function PapersForm({ lang, request, open }: { lang: Lang; request: string; open?: boolean }) {
  const say = words(lang); const id = `pf-${request.slice(0, 8)}`;
  return <details className="add" open={open}><summary>{say('Upload documents', 'رفع مستندات')}</summary><form method="post" encType="multipart/form-data" action={`/api/course-papers?lang=${lang}&request=${request}`}>
    <div className="field"><label htmlFor={id}>{say('Files', 'الملفات')}</label><span className="hint">{say('PDF, JPG or PNG. Up to 10 files, 10 MB each and 25 MB together.', 'ملفات PDF أو JPG أو PNG. حتى 10 ملفات، كل ملف حتى 10 م.ب ومجموعها حتى 25 م.ب.')}</span><input id={id} name="file" type="file" multiple required accept=".pdf,.jpg,.jpeg,.png" /></div><button className="btn line">{say('Upload', 'رفع')}</button></form></details>;
}
