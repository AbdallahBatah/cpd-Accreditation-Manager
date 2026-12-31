import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { site } from '@/lib/site';
import { CopyText } from './CopyText';

/** The badge with the code to paste into a website. */
export function Badge({ lang, number, name }: { lang: Lang; number: string; name: string }) {
  const say = words(lang); const n = encodeURIComponent(number); const code = `<a href="${site.url}/en/verify/${n}" target="_blank" rel="noopener"><img src="${site.url}/api/badge/${n}" width="320" height="100" alt="International CPD accreditation ${number}"></a>`;
  // eslint-disable-next-line @next/next/no-img-element
  return <div className="stack"><p><img src={`/api/badge/${n}`} width={320} height={100} alt={say(`Badge of ${name}`, `شارة ${name}`)} style={{ maxWidth: '100%', height: 'auto' }} /></p><CopyText lang={lang} text={code} label={say('Copy the code for your website', 'نسخ كود الشارة لموقعك')} />
    <p className="muted">{say('Paste the code into your website. The badge opens your public record and says "not current" by itself when the accreditation ends, so do not save it as a picture.', 'الصق الكود في موقعك. تفتح الشارة سجلك العام، وتتحول وحدها إلى «غير سارٍ» عند انتهاء الاعتماد، فلا تحفظها كصورة.')}</p></div>;
}
