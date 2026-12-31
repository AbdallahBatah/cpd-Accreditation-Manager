import { and, asc, count, desc, eq, gte, ilike, lte, or } from 'drizzle-orm';
import Link from 'next/link';
import { Filters, isDay, likeText, PER_PAGE, pageOf, Pages, pick } from '@/components/Filters';
import { ExportLinks } from '@/components/ExportLinks';
import { CertificateTable } from '@/components/ProviderParts';
import { day, statusText } from '@/components/RecordResult';
import { db } from '@/db';
import { accreditationRecords, certificateBatches, certificates } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { isId } from '@/lib/applications';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { issueBlock, providerOf } from '@/lib/providers';
import { mailReady } from '@/lib/mail';
import { sorted } from '@/lib/sorting';
import { currentStatus } from '@/lib/records';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'الدورات والشهادات' : 'Courses and certificates' });
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const s = await searchParams;
  const { organisation, membership } = await requireClient(lang); const p = await providerOf(organisation.id); const path = `/${lang}/account/certificates`;
  const id = (v: string) => (isId(v) ? v : ''); const f = { q: one(s.q).trim().slice(0, 80), course: id(one(s.course)), batch: id(one(s.batch)), from: isDay(one(s.from)), to: isDay(one(s.to)) }; const { sort, order } = sorted(s, 'certificates', desc(certificates.createdAt), asc(certificates.learner)); const page = pageOf(one(s.page));
  const none = '00000000-0000-0000-0000-000000000000'; const mine = eq(certificates.providerId, p?.id ?? none);
  const where = and(mine, f.q ? or(ilike(certificates.learner, likeText(f.q)), ilike(certificates.number, likeText(f.q))) : undefined, f.course ? eq(certificates.recordId, f.course) : undefined, f.batch ? eq(certificates.batchId, f.batch) : undefined, f.from ? gte(certificates.issuedOn, f.from) : undefined, f.to ? lte(certificates.issuedOn, f.to) : undefined);
  const [courses, rows, [all], [batch]] = await Promise.all([
    db().select().from(accreditationRecords).where(eq(accreditationRecords.providerId, p?.id ?? none)).orderBy(desc(accreditationRecords.expiresOn)),
    db().select().from(certificates).where(where).orderBy(...order).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db().select({ n: count() }).from(certificates).where(where),
    f.batch ? db().select().from(certificateBatches).where(and(eq(certificateBatches.id, f.batch), eq(certificateBatches.providerId, p?.id ?? none))) : [],
  ]);
  const cq = one(s.cq).trim().toLowerCase().slice(0, 80); const cs = pick(one(s.cs), Object.keys(statusText) as (keyof typeof statusText)[]);
  const shown = courses.filter((c) => (!cq || c.title.toLowerCase().includes(cq) || c.reference.toLowerCase().includes(cq)) && (!cs || currentStatus(c.status, c.expiresOn) === cs));
  const block = p ? issueBlock(p) : null; const may = !!p && !block && ['owner', 'editor'].includes(membership.role); const live = courses.filter((c) => currentStatus(c.status, c.expiresOn) === 'active');
  return (
    <section className="band sheet"><div className="wrap">
      <div className="title-line"><h1 className="acct-title">{say('Courses and certificates', 'الدورات والشهادات')}</h1>{may && live.length > 0 && <Link className="btn" href={`${path}/issue`}>{say('Issue certificates', 'إصدار شهادات')}</Link>}</div>
      {batch && <div className="notice good" role="status"><p><b>{say(`Certificates issued: ${all.n}`, `الشهادات الصادرة: ${all.n}`)}</b>{batch.skipped > 0 && say(`. Repeated names left out: ${batch.skipped}`, `. أسماء مكررة لم تُضف: ${batch.skipped}`)}</p><p><a className="btn line" href={`/api/certificates/batch/${batch.id}`} download>{say('Download all as one PDF', 'تنزيلها كلها في ملف PDF واحد')}</a></p></div>}
      {block && courses.length > 0 && <p className="notice">{block[lang]}</p>}
      <div className="block"><div className="title-line"><h2>{say('Your accredited courses', 'دوراتك المعتمدة')}</h2>{p && ['owner', 'editor'].includes(membership.role) && <Link className="btn line" href={`/${lang}/account/course-requests#add`}>{say('Ask for a new course', 'طلب دورة جديدة')}</Link>}</div>
        {courses.length > 1 && <Filters lang={lang} path={path} items={[{ name: 'cq', label: say('Course name or reference', 'اسم الدورة أو رقمها'), value: cq }, { name: 'cs', label: say('Status', 'الحالة'), value: cs ?? '', options: Object.entries(statusText).map(([k, v]) => [k, v[lang]]) }]} />}
        {courses.length > 0 && <ExportLinks lang={lang} list="my-courses" />}
        {courses.length ? !shown.length ? <p>{say('Nothing matches.', 'لا توجد نتائج.')}</p> : <ul className="plain-list">{shown.map((c) => { const now = currentStatus(c.status, c.expiresOn); return <li key={c.id}><b><bdi>{c.title}</bdi></b> <span className={`status ${now}`}>{statusText[now][lang]}</span><br /><span className="muted"><bdi>{c.reference}</bdi>. {say('Valid until ', 'سارٍ حتى ')}{day(c.expiresOn, lang)}</span><br /><span className="cell-links row">{may && now === 'active' && <Link href={`${path}/issue?course=${c.id}`}>{say('Issue certificates', 'إصدار شهادات')}</Link>}<a href={`/${lang}/verify/${encodeURIComponent(c.reference)}`} target="_blank">{say('Public page', 'صفحة التحقق')}</a></span></li>; })}</ul>
          : <p>{say('Your courses appear here once they are accredited. You can then issue certificates with a QR code. ', 'تظهر دوراتك هنا بعد اعتمادها، وعندها تصدر شهاداتها مع رمز QR. ')}<Link href={`/${lang}/account/applications`}>{say('Go to your applications', 'انتقل إلى طلباتك')}</Link></p>}</div>
      {(all.n > 0 || Object.values(f).some(Boolean)) && <div className="block"><h2>{say(`Certificates: ${all.n}`, `الشهادات: ${all.n}`)}</h2>
        <Filters lang={lang} path={path} items={[{ name: 'q', label: say('Name or certificate number', 'الاسم أو رقم الشهادة'), value: f.q }, { name: 'course', label: say('Course', 'الدورة'), value: f.course, options: courses.map((c) => [c.id, c.title]) }, { name: 'from', label: say('Issued from', 'صدرت من'), value: f.from, type: 'date' }, { name: 'to', label: say('Issued to', 'صدرت حتى'), value: f.to, type: 'date' }]} keep={sort ? { sort } : undefined} />
        <ExportLinks lang={lang} list="my-certificates" query={{ ...f, sort }} />
        {rows.length ? <CertificateTable lang={lang} rows={rows} mail={mailReady() && ['owner', 'editor'].includes(membership.role)} by={{ path, query: f, sort }} /> : <p>{say('Nothing matches.', 'لا توجد نتائج.')}</p>}<Pages lang={lang} path={path} query={{ ...f, sort }} page={page} total={all.n} />
        <p className="muted" style={{ marginTop: '1rem' }}>{say('If a name is wrong or a certificate should be withdrawn, ', 'إذا كان في الاسم خطأ أو أردت إلغاء شهادة، ')}<Link href={`/${lang}/contact?type=record`}>{say('tell us', 'أخبرنا')}</Link>.</p></div>}
    </div></section>
  );
}
