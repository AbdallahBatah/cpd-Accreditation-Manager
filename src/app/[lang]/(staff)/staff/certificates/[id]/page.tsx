import { eq } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { correctName, revoke } from '@/actions/certificates';
import { ActionForm, AreaField, Field } from '@/components/ActionForm';
import { day } from '@/components/RecordResult';
import { EmailCertificate } from '@/components/EmailCertificate';
import { mailReady } from '@/lib/mail';
import { Rows } from '@/components/ui';
import { db } from '@/db';
import { certificateBatches, certificates, users } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { isId } from '@/lib/applications';
import { certificateStatusText } from '@/lib/certificates';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { staffTitle } from '@/lib/staff-pages';
import { stamp } from '@/lib/stamp';

export const generateMetadata = staffTitle('/certificates');
export default async function Page({ params }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const { id } = await params; const say = words(lang); await requireFull(lang);
  const [row] = isId(id) ? await db().select({ c: certificates, by: users.name }).from(certificates).innerJoin(certificateBatches, eq(certificateBatches.id, certificates.batchId)).innerJoin(users, eq(users.id, certificateBatches.issuedBy)).where(eq(certificates.id, id)) : [];
  if (!row) notFound();
  const { c, by } = row;
  return (
    <section className="band sheet"><div className="wrap">
      <p><Link href={`/${lang}/staff/certificates`}>{say('All certificates', 'كل الشهادات')}</Link></p>
      <h1 className="acct-title"><bdi>{c.learner}</bdi></h1>
      <p className="tags"><span className={`status ${c.status === 'issued' ? 'active' : ''}`}>{certificateStatusText[c.status][lang]}</span></p>
      <div className="narrow-form"><Rows tight rows={[
        [say('Certificate number', 'رقم الشهادة'), <bdi key="n">{c.number}</bdi>], [say('Course', 'الدورة'), <Link key="c" href={`/${lang}/staff/courses/${c.recordId}`}><bdi>{c.title}</bdi></Link>], [say('Provider', 'المزوّد'), <Link key="p" href={`/${lang}/staff/providers/${c.providerId}`}><bdi>{c.provider}</bdi></Link>],
        ...(c.hours ? [[say('CPD hours', 'ساعات CPD'), Number(c.hours)] as [string, number]] : []), ...(c.startedOn ? [[say('Training started', 'بدء التدريب'), day(c.startedOn, lang)] as [string, string]] : []), [say('Training finished', 'انتهاء التدريب'), day(c.completedOn, lang)], ...(c.days ? [[say('Training days', 'أيام التدريب'), c.days] as [string, number]] : []), [say('Issued', 'تاريخ الإصدار'), <span key="i">{stamp(c.createdAt, lang)}, <bdi>{by}</bdi></span>], [say('Payment', 'الدفع'), c.paid ? say('Paid or included', 'مدفوعة أو مشمولة') : say('Not paid', 'غير مدفوعة')],
        ...(c.extras ? ([[say('Trainers', 'المدربون'), c.extras.trainers?.join(say(', ', '، '))], [say('Signatures', 'التواقيع'), c.extras.signers?.map((x) => x.name).join(say(', ', '، '))], [say('Joint certificate with', 'شهادة مشتركة مع'), c.extras.partner], [say('Provider’s sentence', 'جملة المزوّد'), c.extras.statement], ...(c.extras.details ?? [])] as [string, string | undefined][]).filter(([, v]) => v).map(([k, v]) => [k, <span key={k} dir="auto">{v}</span>] as [string, React.ReactNode]) : []),
        ...(c.statusReason ? [[say('Reason', 'السبب'), <span key="r" dir="auto">{c.statusReason}</span>] as [string, React.ReactNode]] : []), ...(c.replacedBy ? [[say('Replaced by', 'استُبدلت بالشهادة'), <bdi key="b">{c.replacedBy}</bdi>] as [string, React.ReactNode]] : []),
      ]} />
        {c.status === 'issued' && <details className="add"><summary>{c.learnerEmail ? say('Email it again or change the address', 'أعد إرسالها أو غيّر البريد') : say('Email it to the learner', 'أرسلها إلى المتدرب بالبريد')}</summary><EmailCertificate lang={lang} id={c.id} email={c.learnerEmail} ready={mailReady()} /></details>}
        <div className="actions" style={{ marginBlock: '1.6rem' }}>{c.status === 'issued' && <a className="btn" href={`/api/certificates/${c.number}`} download>{say('Download PDF', 'تنزيل PDF')}</a>}<a className="btn line" href={`/${lang}/verify/${c.number}`} target="_blank">{say('Public page', 'صفحة التحقق')}</a></div>
        {c.status === 'issued' && <>
          <details className="sure"><summary>{say('Correct the name', 'تصحيح الاسم')}</summary><p>{say('A new certificate is made. The old number will say that it was replaced.', 'تصدر شهادة جديدة، ويظهر على الرقم القديم أنه استُبدل.')}</p><ActionForm compact action={correctName.bind(null, lang, id)} submit={say('Issue the corrected certificate', 'إصدار الشهادة المصححة')} busy="…"><Field name="learner" label={say('Name', 'الاسم')} defaultValue={c.learner} maxLength={100} dir="auto" autoComplete="off" /></ActionForm></details>
          <details className="sure"><summary>{say('Revoke this certificate', 'إلغاء هذه الشهادة')}</summary><p>{say('Anyone who scans the code will see that it was revoked. This cannot be undone.', 'سيرى كل من يمسح الرمز أن الشهادة ملغاة. لا يمكن التراجع عن الإلغاء.')}</p><ActionForm compact action={revoke.bind(null, lang, id)} submit={say('Revoke', 'إلغاء الشهادة')} busy="…"><AreaField name="reason" label={say('Reason, for staff only', 'السبب، للموظفين فقط')} rows={2} maxLength={500} /></ActionForm></details></>}
      </div>
    </div></section>
  );
}
