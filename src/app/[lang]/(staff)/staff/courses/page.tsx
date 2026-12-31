import { and, asc, count, desc, eq, gte, ilike, inArray, isNull, lt, or } from 'drizzle-orm';
import Link from 'next/link';
import { categoryName } from '@/components/ApplicationParts';
import { Filters, likeText, PER_PAGE, pageOf, Pages, pick } from '@/components/Filters';
import { RecordForm } from '@/components/RecordForms';
import { day, statusText } from '@/components/RecordResult';
import { services } from '@/content/services';
import { db } from '@/db';
import { accreditationRecords, activities, applications, certificates, providers } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { isId } from '@/lib/applications';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { newCourseReference, today, yearFrom } from '@/lib/providers';
import { currentStatus } from '@/lib/records';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/courses');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  await requireFull(lang);
  const s = await searchParams; const now = today(); const page = pageOf(one(s.page)); const path = `/${lang}/staff/courses`;
  const f = { q: one(s.q).trim().slice(0, 80), provider: isId(one(s.provider)) ? one(s.provider) : '', status: one(s.status), category: one(s.category) }; const like = likeText(f.q);
  const state = pick(f.status, ['active', 'expired', 'suspended', 'withdrawn'] as const); const category = services.find((x) => x.slug === f.category)?.slug;
  // "Expired" is worked out from the date, as on the public page.
  const where = and(f.q ? or(ilike(accreditationRecords.title, like), ilike(accreditationRecords.reference, like), ilike(providers.name, like)) : undefined, f.provider ? eq(accreditationRecords.providerId, f.provider) : undefined, category ? eq(accreditationRecords.category, category) : undefined,
    state === 'active' ? and(eq(accreditationRecords.status, 'active'), gte(accreditationRecords.expiresOn, now)) : state === 'expired' ? or(eq(accreditationRecords.status, 'expired'), and(eq(accreditationRecords.status, 'active'), lt(accreditationRecords.expiresOn, now))) : state && eq(accreditationRecords.status, state));
  // Opened from an application: what the client wrote about the activity is filled in.
  const from = one(s.activity); const [activity] = isId(from) ? await db().select({ title: activities.title, category: activities.category, providerId: providers.id }).from(activities).innerJoin(applications, eq(applications.id, activities.applicationId)).leftJoin(providers, eq(providers.organisationId, applications.organisationId)).where(and(eq(activities.id, from), isNull(activities.removedAt), eq(applications.status, 'complete'))) : [];
  const start = { reference: newCourseReference(), issuedOn: now, expiresOn: yearFrom(now), title: activity?.title, category: activity?.category, providerId: activity?.providerId ?? (f.provider || undefined) };
  const [rows, [all], list] = await Promise.all([
    db().select({ r: accreditationRecords, provider: providers.name }).from(accreditationRecords).innerJoin(providers, eq(providers.id, accreditationRecords.providerId))
      .where(where).orderBy(desc(accreditationRecords.createdAt)).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db().select({ n: count() }).from(accreditationRecords).innerJoin(providers, eq(providers.id, accreditationRecords.providerId)).where(where),
    db().select().from(providers).orderBy(asc(providers.name)),
  ]);
  const issued = rows.length ? await db().select({ id: certificates.recordId, n: count() }).from(certificates).where(inArray(certificates.recordId, rows.map(({ r }) => r.id))).groupBy(certificates.recordId) : [];
  return (
    <section className="band sheet"><div className="wrap">
      <div className="title-line"><h1 className="acct-title">{say('Accredited courses', 'الدورات المعتمدة')}</h1><a className="btn" href="#add">{say('Add a course', 'إضافة دورة')}</a></div>
      <p style={{ marginBottom: '1.6rem' }}>{say('This is the public register. Anyone can look up these references on the Verify page.', 'هذا هو السجل العام. يمكن لأي شخص البحث عن هذه الأرقام في صفحة التحقق.')}</p>
      <Filters lang={lang} path={path} items={[
        { name: 'q', label: say('Name, reference or provider', 'الاسم أو الرقم أو المزوّد'), value: f.q }, { name: 'provider', label: say('Provider', 'المزوّد'), value: f.provider, options: list.map((x) => [x.id, (lang === 'ar' && x.nameAr) || x.name]) },
        { name: 'status', label: say('Status', 'الحالة'), value: state ?? '', options: (['active', 'expired', 'suspended', 'withdrawn'] as const).map((x) => [x, statusText[x][lang]]) }, { name: 'category', label: say('Category', 'الفئة'), value: category ?? '', options: services.map((x) => [x.slug, x.name[lang]]) },
      ]} />
      <p className="muted" role="status">{say(`Courses found: ${all.n}`, `عدد الدورات: ${all.n}`)}</p>
      {!rows.length ? <p style={{ marginTop: '1.5rem' }}>{f.q || f.provider || state || category ? say('Nothing matches.', 'لا توجد نتائج.') : say('No accredited courses yet.', 'لا توجد دورات معتمدة بعد.')}</p> : <div className="scroll" style={{ marginTop: '1.5rem' }} tabIndex={0} role="region" aria-label={say('Accredited courses', 'الدورات المعتمدة')}><table>
        <thead><tr><th>{say('Course', 'الدورة')}</th><th>{say('Reference', 'الرقم المرجعي')}</th><th>{say('Provider', 'المزوّد')}</th><th>{say('Valid until', 'سارٍ حتى')}</th><th>{say('Status', 'الحالة')}</th><th>{say('Certificates', 'الشهادات')}</th></tr></thead>
        <tbody>{rows.map(({ r, provider }) => { const s = currentStatus(r.status, r.expiresOn); return <tr key={r.id}><td><b><Link href={`/${lang}/staff/courses/${r.id}`}><bdi>{r.title}</bdi></Link></b><br /><span className="muted">{categoryName(r.category, lang)}</span></td><td><bdi>{r.reference}</bdi></td><td><Link href={`/${lang}/staff/providers/${r.providerId}`}><bdi>{provider}</bdi></Link></td><td>{day(r.expiresOn, lang)}</td><td><span className={`status ${s}`}>{statusText[s][lang]}</span></td><td><Link href={`/${lang}/staff/certificates?course=${r.id}`}>{issued.find((x) => x.id === r.id)?.n ?? 0}</Link></td></tr>; })}</tbody>
      </table></div>}
      <Pages lang={lang} path={path} query={f} page={page} total={all.n} />
      <div className="group" id="add" style={{ marginTop: '2.5rem' }}><h2>{say('Add an accredited course', 'إضافة دورة معتمدة')}</h2>
        {list.length ? <RecordForm key={from + f.provider} lang={lang} providers={list} start={start} /> : <p>{say('Add the provider first. ', 'أضف المزوّد أولاً. ')}<Link href={`/${lang}/staff/providers`}>{say('Go to providers', 'انتقل إلى المزوّدين')}</Link></p>}</div>
    </div></section>
  );
}
