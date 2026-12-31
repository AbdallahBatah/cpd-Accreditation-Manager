import { and, asc, desc, eq, ilike, or } from 'drizzle-orm';
import Link from 'next/link';
import { categoryName } from '@/components/ApplicationParts';
import { RecordForm } from '@/components/RecordForms';
import { day, statusText } from '@/components/RecordResult';
import { db } from '@/db';
import { accreditationRecords, providers } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { currentStatus } from '@/lib/records';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/courses');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  await requireFull(lang);
  const q = one((await searchParams).q).trim().slice(0, 80); const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
  const [rows, list] = await Promise.all([
    db().select({ r: accreditationRecords, provider: providers.name }).from(accreditationRecords).innerJoin(providers, eq(providers.id, accreditationRecords.providerId))
      .where(and(q ? or(ilike(accreditationRecords.title, like), ilike(accreditationRecords.reference, like), ilike(providers.name, like)) : undefined)).orderBy(desc(accreditationRecords.createdAt)).limit(300),
    db().select().from(providers).orderBy(asc(providers.name)),
  ]);
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Accredited courses', 'الدورات المعتمدة')}</h1>
      <p style={{ marginBottom: '1.6rem' }}>{say('This is the public register. Anyone can look up these references on the Verify page.', 'هذا هو السجل العام. يمكن لأي شخص البحث عن هذه الأرقام في صفحة التحقق.')}</p>
      <form className="lookup" method="get" role="search"><div className="field"><label htmlFor="q">{say('Name, reference or provider', 'الاسم أو الرقم أو المزوّد')}</label><input id="q" name="q" defaultValue={q} dir="auto" maxLength={80} /></div><button className="btn line">{say('Search', 'بحث')}</button></form>
      {!rows.length ? <p style={{ marginTop: '1.5rem' }}>{q ? say('Nothing matches.', 'لا توجد نتائج.') : say('No accredited courses yet.', 'لا توجد دورات معتمدة بعد.')}</p> : <div className="scroll" style={{ marginTop: '1.5rem' }} tabIndex={0} role="region" aria-label={say('Accredited courses', 'الدورات المعتمدة')}><table>
        <thead><tr><th>{say('Course', 'الدورة')}</th><th>{say('Reference', 'الرقم المرجعي')}</th><th>{say('Provider', 'المزوّد')}</th><th>{say('Valid until', 'سارٍ حتى')}</th><th>{say('Status', 'الحالة')}</th></tr></thead>
        <tbody>{rows.map(({ r, provider }) => { const s = currentStatus(r.status, r.expiresOn); return <tr key={r.id}><td><b><Link href={`/${lang}/staff/courses/${r.id}`}><bdi>{r.title}</bdi></Link></b><br /><span className="muted">{categoryName(r.category, lang)}</span></td><td><bdi>{r.reference}</bdi></td><td><bdi>{provider}</bdi></td><td>{day(r.expiresOn, lang)}</td><td><span className={`status ${s}`}>{statusText[s][lang]}</span></td></tr>; })}</tbody>
      </table></div>}
      <div className="group" style={{ marginTop: '2.5rem' }}><h2>{say('Add an accredited course', 'إضافة دورة معتمدة')}</h2>
        {list.length ? <RecordForm lang={lang} providers={list} /> : <p>{say('Add the provider first. ', 'أضف المزوّد أولاً. ')}<Link href={`/${lang}/staff/providers`}>{say('Go to providers', 'انتقل إلى المزوّدين')}</Link></p>}</div>
    </div></section>
  );
}
