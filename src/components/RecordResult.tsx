import Link from 'next/link';
import { Lookup } from '@/components/Lookup';
import { PageHead, Rows } from '@/components/ui';
import { serviceBySlug } from '@/content/services';
import type { Lang, T } from '@/lib/i18n';
import { text, wording } from '@/lib/content';
import { cleanReference, findRecord, type PublicStatus } from '@/lib/records';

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
export const verifyTitle = { en: 'Verify an accreditation', ar: 'التحقق من اعتماد' };
export const verifyLead = { en: 'Enter the reference printed next to our mark. You will see what was accredited and its status today.', ar: 'أدخل الرقم المرجعي المطبوع بجانب علامتنا لترى ما الذي تم اعتماده وحالته اليوم.' };

export const day = (v: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn-ca-gregory' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${v}T00:00:00Z`));

export async function VerifyView({ lang, reference }: { lang: Lang; reference: string }) {
  const L = wording(lang);
  const ref = cleanReference(reference);
  let result: Awaited<ReturnType<typeof findRecord>> | 'error' = null;
  if (ref) {
    try { result = await findRecord(ref); } catch (e) {
      console.error('Record lookup failed:', e instanceof Error ? e.message : 'unknown error');
      result = 'error';
    }
  }
  return (
    <>
      <PageHead lang={lang} title={verifyTitle} lead={verifyLead} />
      <section className="band"><div className="wrap split lean">
        <div><Lookup lang={lang} value={ref} />
          <p className="muted" style={{ marginTop: '1.5rem' }}>{L({ en: 'The record confirms the activity, not whether a particular person completed it.', ar: 'يؤكد السجل اعتماد النشاط، ولا يؤكد إكمال شخص معيّن له.' })}</p></div>
        <div aria-live="polite">
          {!ref && <div className="notice"><h2 style={{ fontSize: '1.25rem' }}>{L({ en: 'Where to find the reference', ar: 'أين تجد الرقم المرجعي' })}</h2><p>{L({ en: 'It appears beside the International CPD mark on the provider’s course page, brochure or certificate. If there is no reference, ask the provider for it.', ar: 'يظهر بجانب علامة International CPD في صفحة الدورة لدى المزوّد أو كتيّبها أو الشهادة. وإذا لم تجده فاطلبه من المزوّد.' })}</p></div>}
          {result === 'error' && <div className="notice bad"><h2 style={{ fontSize: '1.25rem' }}>{L({ en: 'We cannot check records right now', ar: 'لا يمكننا التحقق من السجلات الآن' })}</h2><p>{L({ en: 'This says nothing about the accreditation itself. Please try again in a few minutes.', ar: 'لا يعني ذلك شيئاً عن الاعتماد نفسه. يرجى المحاولة بعد دقائق.' })}</p></div>}
          {ref && result === null && <div className="notice bad"><h2 style={{ fontSize: '1.25rem' }}>{L({ en: 'No record with this reference', ar: 'لا يوجد سجل بهذا الرقم' })}</h2>
            <p>{L({ en: 'Check the reference and try again. If it is printed correctly and still not found, tell us so we can look into it.', ar: 'راجع الرقم وحاول مرة أخرى. وإذا كان مطبوعاً بشكل صحيح ولم نجده، فأخبرنا لنتحقق من الأمر.' })}</p>
            <p><Link href={`/${lang}/contact?type=record`}>{L({ en: 'Report a reference', ar: 'أبلغ عن رقم مرجعي' })}</Link></p></div>}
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
