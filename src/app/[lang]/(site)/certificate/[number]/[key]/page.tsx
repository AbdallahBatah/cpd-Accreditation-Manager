import { and, eq } from 'drizzle-orm';
import Link from 'next/link';
import { sendSurvey } from '@/actions/learners';
import { ActionForm, AreaField, FieldError } from '@/components/ActionForm';
import { LinkedInButton, StarField } from '@/components/LearnerParts';
import { day } from '@/components/RecordResult';
import { Rows } from '@/components/ui';
import { db } from '@/db';
import { certificates, surveys } from '@/db/schema';
import { isCertificateNumber } from '@/lib/certificates';
import { words } from '@/lib/form';
import { keyWorks } from '@/lib/learners';
import { read, type PageParams } from '@/lib/page';

export const dynamic = 'force-dynamic';
type P = PageParams<{ number: string; key: string }>;
export const generateMetadata = async ({ params }: P) => ({ title: (await read(params)).ar ? 'شهادتك' : 'Your certificate', robots: { index: false }, referrer: 'no-referrer' as const });
export default async function Page({ params }: P) {
  const { lang } = await read(params); const say = words(lang); const { number, key } = await params;
  const [c] = isCertificateNumber(number) && keyWorks(number, key) ? await db().select().from(certificates).where(eq(certificates.number, number)) : [];
  const [done] = c ? await db().select({ id: surveys.id }).from(surveys).where(and(eq(surveys.certificateId, c.id))) : [];
  const live = c?.status === 'issued';
  return (
    <section className="band sheet"><div className="wrap">
      {!live ? <><h1 className="acct-title">{c ? say('This certificate is no longer in use', 'هذه الشهادة لم تعد مستخدمة') : say('We did not find this certificate', 'لم نجد هذه الشهادة')}</h1><p>{c?.replacedBy ? say('A corrected certificate was issued. Ask your training provider for it.', 'صدرت شهادة مصححة. اطلبها من مزوّد التدريب.') : say('Open the link from the email again, or ask your training provider.', 'افتح الرابط من الرسالة مرة أخرى، أو اسأل مزوّد التدريب.')}</p></> : <>
        <h1 className="acct-title">{say('Your certificate, ', 'شهادتك، ')}<bdi>{c.learner}</bdi></h1>
        <div className="split lean"><div className="stack"><h2 className="mid"><bdi>{c.title}</bdi></h2>
          <Rows tight rows={[[say('Provider', 'الجهة المقدِّمة'), <bdi key="p">{c.provider}</bdi>], ...(c.hours ? [[say('CPD hours', 'ساعات CPD'), Number(c.hours)] as [string, number]] : []), [say('Completed', 'تاريخ الإكمال'), day(c.completedOn, lang)], [say('Certificate number', 'رقم الشهادة'), <bdi key="n">{c.number}</bdi>]]} />
          <div className="actions"><a className="btn" href={`/api/learner-certificate/${c.number}?key=${encodeURIComponent(key)}`} download>{say('Download PDF', 'تنزيل PDF')}</a><LinkedInButton c={c} lang={lang} /></div>
          <p><Link href={`/${lang}/verify/${c.number}`}>{say('The page others see when they check it', 'الصفحة التي يراها من يتحقق منها')}</Link><br /><Link href={`/${lang}/my-certificates`}>{say('All my certificates and hours', 'كل شهاداتي وساعاتي')}</Link></p></div>
          <div className="frame"><div className="in stack"><h2 className="mid">{say('How was the training?', 'كيف كان التدريب؟')}</h2>
            {done ? <p className="notice good" role="status">{say('Thank you, we have your rating.', 'شكراً لك، وصلنا تقييمك.')}</p> : <><p className="muted">{say('The training company sees the stars and comment without your name. International CPD can see your name.', 'ترى شركة التدريب النجوم والتعليق من دون اسمك، وتستطيع International CPD رؤية اسمك.')}</p>
              <ActionForm lang={lang} action={sendSurvey.bind(null, lang, number, key)} submit={say('Send my rating', 'إرسال تقييمي')} busy="…">
                <StarField lang={lang} name="company" label={say('Training company', 'شركة التدريب')} /><FieldError name="company" /><StarField lang={lang} name="trainer" label={say('Trainer', 'المدرب')} optional /><StarField lang={lang} name="icpd" label="International CPD" optional />
                <AreaField name="comment" label={say('Comment', 'تعليق')} optional={say('(optional)', '(اختياري)')} rows={3} maxLength={1000} /></ActionForm></>}</div></div></div></>}
    </div></section>
  );
}
