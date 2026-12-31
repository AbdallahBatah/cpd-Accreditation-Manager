import { uploadDesign } from '@/actions/designs';
import type { Lang } from '@/lib/i18n';
import { words } from '@/lib/form';
import { ActionForm, Field, SelectField } from './ActionForm';

export function DesignForm({ lang, as, providers }: { lang: Lang; as: 'staff' | 'client'; providers?: [string, string][] }) {
  const say = words(lang);
  return <ActionForm lang={lang} action={uploadDesign.bind(null, lang, as)} submit={say('Upload the design', 'رفع التصميم')} busy={say('Uploading', 'جارٍ الرفع')} className="btn line" resetOnOk>
    <p>{say('Start from the sample file and change what you like. Our seal, the CPD wording, the certificate number, the QR code and the legal line always stay. ', 'ابدأ من الملف النموذجي وغيّر ما تريد. يبقى ختمنا وعبارات CPD ورقم الشهادة ورمز QR والنص القانوني دائماً. ')}<a href="/api/designs/sample" download>{say('Download the sample file', 'تنزيل الملف النموذجي')}</a></p>
    <Field name="name" id="design-name" label={say('Name of the design', 'اسم التصميم')} maxLength={60} dir="auto" autoComplete="off" />
    {providers && <SelectField name="providerId" id="design-provider" label={say('Who can use it', 'من يستخدمه')} empty={say('Every provider', 'كل المزوّدين')} options={providers} />}
    <Field name="file" id="design-file" type="file" accept=".html,.htm" label={say('HTML file', 'ملف HTML')} hint={say('Up to 600 KB, with any pictures inside the file', 'حتى 600 ك.ب، والصور داخل الملف نفسه')} />
  </ActionForm>;
}
