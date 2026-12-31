import { emailCertificate } from '@/actions/certificates';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { ActionForm, Field, Tick } from './ActionForm';

export function EmailCertificate({ lang, id, email, ready }: { lang: Lang; id: string; email: string | null; ready: boolean }) {
  const say = words(lang);
  return <ActionForm compact lang={lang} action={emailCertificate.bind(null, lang, id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><Field id={`em-${id}`} name="email" type="email" label={say('Learner’s email', 'بريد المتدرب')} defaultValue={email ?? ''} maxLength={200} dir="ltr" autoComplete="off" />{ready && <><Tick name="send" defaultChecked>{say('Send the certificate now', 'إرسال الشهادة الآن')}</Tick><div className="gap" /></>}</ActionForm>;
}
