import Link from 'next/link';
import { LinkedInButton } from '@/components/LearnerParts';
import { Lookup } from '@/components/Lookup';
import { PageHead, Rows } from '@/components/ui';
import { serviceBySlug } from '@/content/services';
import type { Lang, T } from '@/lib/i18n';
import { text, wording } from '@/lib/content';
import { certificateStatusText, findCertificate, isCertificateNumber } from '@/lib/certificates';
import { cleanReference, findProvider, findRecord, type PublicStatus } from '@/lib/records';

export const statusText: Record<PublicStatus, T> = {
  active: { en: 'Current', ar: 'سارٍ' }, expired: { en: 'Expired', ar: 'منتهٍ' },
  suspended: { en: 'Suspended', ar: 'معلّق' }, withdrawn: { en: 'Withdrawn', ar: 'مسحوب' },
};
const statusHelp: Record<PublicStatus, T> = {
  active: { en: 'You may rely on this record today. Compare the title, provider and dates with what you were shown.', ar: 'يمكنك الاعتماد على هذا السجل اليوم. قارن العنوان والجهة والتواريخ بما عُرض عليك.' },
  expired: { en: 'The accreditation has ended and has not been renewed. Certificates properly issued before that date are not cancelled by it.', ar: 'انتهى الاعتماد ولم يُجدَّد. ولا تُلغى بسبب ذلك الشهادات التي صدرت بشكل صحيح قبل هذا التاريخ.' },
  suspended: { en: 'The provider may not describe this activity as currently accredited while it is suspended.', ar: 'لا يجوز للمزوّد وصف هذا النشاط بأنه معتمد حالياً أثناء التعليق.' },
  withdrawn: { en: 'This accreditation was ended by a formal decision. The activity is not currently accredited.', ar: 'أُنهي هذا الاعتماد بقرار رسمي، والنشاط غير معتمد حالياً.' },
};
export const verifyTitle = { en: 'Verify a certificate or accreditation', ar: 'التحقق من شهادة أو اعتماد' };
export const verifyLead = { en: 'Enter the number printed on the certificate or next to our mark. You will see what it covers and its status today.', ar: 'أدخل الرقم المطبوع على الشهادة أو بجانب علامتنا لترى ما يخصّه وحالته اليوم.' };

export const day = (v: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn-ca-gregory' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${v}T00:00:00Z`));

export async function VerifyView({ lang, reference }: { lang: Lang; reference: string }) {
  const L = wording(lang);
  const ref = cleanReference(reference);
  let result: Awaited<ReturnType<typeof findRecord>> | 'error' = null; let certificate: Awaited<ReturnType<typeof findCertificate>> = null; let provider: Awaited<ReturnType<typeof findProvider>> = null;
  if (ref) {
    try { if (isCertificateNumber(ref)) certificate = await findCertificate(ref); else { result = await findRecord(ref); if (!result) provider = await findProvider(ref); } } catch (e) {
      console.error('Record lookup failed:', e instanceof Error ? e.message : 'unknown error');
      result = 'error';
    }
  }
  return (
    <>
      <PageHead lang={lang} title={verifyTitle} lead={verifyLead} />
      <section className="band"><div className="wrap split lean">
        <div><Lookup lang={lang} value={ref} />
          <p className="muted" style={{ marginTop: '1.5rem' }}>{L({ en: 'An accreditation number confirms the activity. To confirm that a person completed it, enter the number that starts with CERT.', ar: 'رقم الاعتماد يؤكد اعتماد النشاط. وللتأكد من أن شخصاً أكمله، أدخل الرقم الذي يبدأ بـ CERT.' })}</p></div>
        <div aria-live="polite">
          {!ref && <div className="notice"><h2 style={{ fontSize: '1.25rem' }}>{L({ en: 'Where to find the number', ar: 'أين تجد الرقم' })}</h2><p>{L({ en: 'On a certificate, it is at the bottom and starts with CERT. You can also scan the QR code. A course has its own number beside the International CPD mark on the provider’s page or brochure.', ar: 'تجده أسفل الشهادة ويبدأ بـ CERT، ويمكنك أيضاً مسح رمز QR. وللدورة رقم خاص بها بجانب علامة International CPD في صفحة المزوّد أو كتيّبه.' })}</p></div>}
          {result === 'error' && <div className="notice bad"><h2 style={{ fontSize: '1.25rem' }}>{L({ en: 'We cannot check records right now', ar: 'لا يمكننا التحقق من السجلات الآن' })}</h2><p>{L({ en: 'This says nothing about the accreditation itself. Please try again in a few minutes.', ar: 'لا يعني ذلك شيئاً عن الاعتماد نفسه. يرجى المحاولة بعد دقائق.' })}</p></div>}
          {ref && result === null && !certificate && !provider && <div className="notice bad"><h2 style={{ fontSize: '1.25rem' }}>{L({ en: 'No record with this number', ar: 'لا يوجد سجل بهذا الرقم' })}</h2>
            <p>{L({ en: 'Check the number and try again. If it is printed correctly and still not found, tell us so we can look into it.', ar: 'راجع الرقم وحاول مرة أخرى. وإذا كان مطبوعاً بشكل صحيح ولم نجده، فأخبرنا لنتحقق من الأمر.' })}</p>
            <p><Link href={`/${lang}/contact?type=record`}>{L({ en: 'Report a number', ar: 'أبلغ عن رقم' })}</Link></p></div>}
          {provider && <div className="frame"><div className="in">
            <span className={`status ${provider.paused ? '' : provider.status}`}>{provider.paused ? L({ en: 'Not current', ar: 'غير سارٍ حالياً' }) : text(statusText[provider.status])[lang]}</span>
            <h2 style={{ margin: '1rem 0 1.2rem', fontSize: '1.6rem' }}><bdi>{provider.name}</bdi></h2>
            <Rows tight rows={[
              [L({ en: 'Accreditation number', ar: 'رقم الاعتماد' }), <bdi key="n">{provider.number}</bdi>],
              ...(provider.from ? [[L({ en: 'Accredited from', ar: 'معتمد من' }), day(provider.from, lang)] as [string, string]] : []),
              [L({ en: 'Valid until', ar: 'سارٍ حتى' }), day(provider.until, lang)],
            ]} />
            <p style={{ marginTop: '1.2rem' }}>{L({ en: 'This number belongs to the provider. Accreditation covers only the activities listed here, not everything the provider offers.', ar: 'هذا الرقم يخص المزوّد. ويشمل الاعتماد الأنشطة المذكورة هنا فقط، وليس كل ما يقدمه.' })}</p>
            {!provider.paused && provider.status === 'active' && provider.courses.length > 0 && <ul className="plain-list" style={{ marginTop: '1rem' }}>{provider.courses.map((c) => <li key={c.reference}><Link href={`/${lang}/verify/${encodeURIComponent(c.reference)}`}><bdi>{c.title}</bdi></Link></li>)}</ul>}
            <p style={{ marginTop: '.8rem' }}><Link href={`/${lang}/contact?type=record`}>{L({ en: 'Report something that does not match', ar: 'أبلغ عن شيء غير متطابق' })}</Link></p>
          </div></div>}
          {certificate && <div className="frame"><div className="in">
            <span className={`status ${certificate.status === 'issued' ? 'active' : ''}`}>{text(certificateStatusText[certificate.status])[lang]}</span>
            <h2 style={{ margin: '1rem 0 1.2rem', fontSize: '1.6rem' }}><bdi>{certificate.title}</bdi></h2>
            <Rows tight rows={[
              [L({ en: 'Awarded to', ar: 'مُنحت إلى' }), <bdi key="l">{certificate.learner}</bdi>],
              [L({ en: 'Certificate number', ar: 'رقم الشهادة' }), <bdi key="n">{certificate.number}</bdi>],
              [L({ en: 'Provider', ar: 'الجهة المقدِّمة' }), <bdi key="p">{certificate.provider}</bdi>],
              ...(certificate.hours ? [[L({ en: 'CPD hours', ar: 'ساعات CPD' }), String(Number(certificate.hours))] as [string, string]] : []),
              ...(certificate.startedOn ? [[L({ en: 'Training started', ar: 'بدء التدريب' }), day(certificate.startedOn, lang)] as [string, string]] : []),
              [L({ en: 'Training finished', ar: 'انتهاء التدريب' }), day(certificate.completedOn, lang)],
              ...(certificate.days ? [[L({ en: 'Training days', ar: 'أيام التدريب' }), String(certificate.days)] as [string, string]] : []),
              [L({ en: 'Issued', ar: 'تاريخ الإصدار' }), day(certificate.issuedOn, lang)],
              [L({ en: 'Accreditation of the course today', ar: 'اعتماد الدورة اليوم' }), <Link key="a" href={`/${lang}/verify/${encodeURIComponent(certificate.reference)}`}>{text(statusText[certificate.course])[lang]}</Link>],
            ]} />
            <p style={{ marginTop: '1.2rem' }}>{certificate.status === 'issued' ? L({ en: 'This certificate is genuine. For privacy we show only part of the name: compare it, the course and the dates with the certificate you were given.', ar: 'هذه الشهادة صحيحة. نعرض جزءاً من الاسم فقط حفاظاً على الخصوصية، فقارنه مع اسم الدورة والتواريخ بالشهادة التي لديك.' }) : certificate.status === 'replaced' ? L({ en: 'This certificate was replaced by a corrected one. Ask its holder for the new certificate.', ar: 'استُبدلت هذه الشهادة بأخرى مصححة. اطلب الشهادة الجديدة من صاحبها.' }) : L({ en: 'This certificate was revoked. Do not rely on it.', ar: 'أُلغيت هذه الشهادة، فلا تعتمد عليها.' })}</p>
            {certificate.status === 'issued' && <p style={{ marginTop: '.8rem' }}>{L({ en: 'Is this your certificate?', ar: 'هل هذه شهادتك؟' })} <LinkedInButton c={certificate} lang={lang} className="" /> {L({ en: 'or', ar: 'أو' })} <Link href={`/${lang}/my-certificates`}>{L({ en: 'see all your certificates and hours', ar: 'اعرض كل شهاداتك وساعاتك' })}</Link></p>}
            <p style={{ marginTop: '.8rem' }}><Link href={`/${lang}/contact?type=record`}>{L({ en: 'Report something that does not match', ar: 'أبلغ عن شيء غير متطابق' })}</Link></p>
          </div></div>}
          {result && result !== 'error' && <div className="frame"><div className="in">
            <span className={`status ${result.status}`}>{text(statusText[result.status])[lang]}</span>
            <h2 style={{ margin: '1rem 0 1.2rem', fontSize: '1.6rem' }}><bdi>{result.title}</bdi></h2>
            <Rows tight rows={[
              [L({ en: 'Reference', ar: 'الرقم المرجعي' }), <bdi key="r">{result.reference}</bdi>],
              [L({ en: 'Provider', ar: 'الجهة المقدِّمة' }), <bdi key="p">{result.provider}</bdi>],
              [L({ en: 'Category', ar: 'الفئة' }), serviceBySlug(result.category)?.name[lang] ?? result.category],
              ...(result.deliveryMode ? [[L({ en: 'Delivery', ar: 'طريقة التقديم' }), result.deliveryMode] as [string, string]] : []),
              ...(result.cpdHours ? [[L({ en: 'CPD hours', ar: 'ساعات CPD' }), L({ en: `Up to ${Number(result.cpdHours)}`, ar: `حتى ${Number(result.cpdHours)}` })] as [string, string]] : []),
              [L({ en: 'Issued', ar: 'تاريخ الإصدار' }), day(result.issuedOn, lang)],
              [L({ en: 'Valid until', ar: 'سارٍ حتى' }), day(result.expiresOn, lang)],
            ]} />
            <p style={{ marginTop: '1.2rem' }}>{text(statusHelp[result.status])[lang]}</p>
            <p style={{ marginTop: '.8rem' }}><Link href={`/${lang}/learners`}>{L({ en: 'How to read a record or certificate', ar: 'كيف تقرأ السجل أو الشهادة' })}</Link></p>
            <p><Link href={`/${lang}/contact?type=record`}>{L({ en: 'Report something that does not match', ar: 'أبلغ عن شيء غير متطابق' })}</Link></p>
          </div></div>}
        </div>
      </div></section>
    </>
  );
}
