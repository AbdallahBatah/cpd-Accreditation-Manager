import { and, asc, eq, gte } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { removeRecord } from '@/actions/records';
import { ActionForm, Field } from '@/components/ActionForm';
import { Dates } from '@/components/OfferParts';
import { RecordForm } from '@/components/RecordForms';
import { db } from '@/db';
import { accreditationRecords, providers, sessionsOnOffer } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { isId } from '@/lib/applications';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { today } from '@/lib/providers';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/courses');
export default async function Page({ params, searchParams }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const { id } = await params; const say = words(lang);
  await requireFull(lang);
  const [r] = isId(id) ? await db().select().from(accreditationRecords).where(eq(accreditationRecords.id, id)) : [];
  if (!r) notFound();
  const list = await db().select().from(providers).orderBy(asc(providers.name));
  const dates = await db().select().from(sessionsOnOffer).where(and(eq(sessionsOnOffer.recordId, id), gte(sessionsOnOffer.endsOn, today()))).orderBy(asc(sessionsOnOffer.startsOn));
  return (
    <section className="band sheet"><div className="wrap">
      <p><Link href={`/${lang}/staff/courses`}>{say('All accredited courses', 'كل الدورات المعتمدة')}</Link></p>
      <h1 className="acct-title"><bdi>{r.title}</bdi></h1>
      <p style={{ marginBottom: '1.6rem' }}><Link href={`/${lang}/verify/${encodeURIComponent(r.reference)}`} target="_blank">{say('Open the public page', 'فتح الصفحة العامة')}</Link></p>
      {one((await searchParams).done) === '1' && <p className="notice good" role="status">{say('Added. It is public now.', 'أُضيفت الدورة، وهي ظاهرة للجميع الآن.')}</p>}
      {['active', 'expired'].includes(r.status) && <div className="actions" style={{ margin: '0 0 2rem' }}><Link className="btn" href={`/${lang}/staff/certificates/issue?course=${id}`}>{say('Issue certificates', 'إصدار شهادات')}</Link><Link className="btn line" href={`/${lang}/staff/certificates?course=${id}`}>{say('Its certificates', 'شهادات هذه الدورة')}</Link><Link className="btn line" href={`/${lang}/staff/providers/${r.providerId}`}>{say('Its provider', 'مزوّد هذه الدورة')}</Link></div>}
      <div className="group" id="dates"><div className="stack"><h2>{say('Coming dates', 'المواعيد القادمة')}</h2><p className="muted">{say('Shown in the public calendar when the provider is listed.', 'تظهر في التقويم العام إذا كان المزوّد ظاهراً في الدليل.')}</p></div><Dates lang={lang} course={r} list={dates} /></div>
      <div className="narrow-form"><RecordForm lang={lang} record={r} providers={list} />
        <details className="sure"><summary>{say('Delete an entry made by mistake', 'حذف إدخال خاطئ')}</summary>
          <p>{say('If a real accreditation has ended, choose "Withdrawn" above instead. Deleting cannot be undone.', 'إذا انتهى اعتماد حقيقي، فاختر «مسحوب» أعلاه بدلاً من الحذف. لا يمكن التراجع عن الحذف.')}</p>
          <ActionForm compact action={removeRecord.bind(null, lang, id)} submit={say('Delete', 'حذف')} busy="…"><Field name="again" label={say('Type the reference to confirm', 'اكتب الرقم المرجعي للتأكيد')} dir="ltr" autoComplete="off" maxLength={60} /></ActionForm></details></div>
    </div></section>
  );
}
