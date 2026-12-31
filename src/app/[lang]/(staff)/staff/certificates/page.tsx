import { and, asc, count, desc, eq, gte, ilike, lte, or, sum } from 'drizzle-orm';
import Link from 'next/link';
import { Filters, isDay, likeText, PER_PAGE, pageOf, Pages, pick } from '@/components/Filters';
import { CertificateTable } from '@/components/ProviderParts';
import { db } from '@/db';
import { accreditationRecords, certificateBatches, certificates, certificateStatus, providers } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { isId } from '@/lib/applications';
import { certificateStatusText } from '@/lib/certificates';
import { words } from '@/lib/form';
import { certificateFilter } from '@/lib/filters';
import { ExportLinks } from '@/components/ExportLinks';
import { one, read, type PageParams } from '@/lib/page';
import { mailReady } from '@/lib/mail';
import { sorted } from '@/lib/sorting';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/certificates');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const s = await searchParams;
  await requireFull(lang);
  const page = pageOf(one(s.page)); const path = `/${lang}/staff/certificates`; const { f, status, where } = certificateFilter(s); const { sort, order } = sorted(s, 'certificates', desc(certificates.createdAt), asc(certificates.learner));
  const [rows, [all], who, courses, [batch]] = await Promise.all([
    db().select().from(certificates).where(where).orderBy(...order).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db().select({ n: count(), h: sum(certificates.hours) }).from(certificates).where(where),
    db().select({ id: providers.id, name: providers.name }).from(providers).orderBy(asc(providers.name)),
    db().select({ id: accreditationRecords.id, title: accreditationRecords.title }).from(accreditationRecords).where(f.provider ? eq(accreditationRecords.providerId, f.provider) : undefined).orderBy(asc(accreditationRecords.title)),
    f.batch ? db().select().from(certificateBatches).where(eq(certificateBatches.id, f.batch)) : [],
  ]);
  return (
    <section className="band sheet"><div className="wrap">
      <div className="title-line"><h1 className="acct-title">{say('Certificates', 'الشهادات')}</h1><Link className="btn" href={`${path}/issue`}>{say('Issue certificates', 'إصدار شهادات')}</Link></div>
      {batch && <div className="notice good" role="status"><p><b>{say(`Certificates issued: ${all.n}`, `الشهادات الصادرة: ${all.n}`)}</b>{batch.skipped > 0 && say(`. Repeated names left out: ${batch.skipped}`, `. أسماء مكررة لم تُضف: ${batch.skipped}`)}</p><p><a className="btn line" href={`/api/certificates/batch/${batch.id}`} download>{say('Download all as one PDF', 'تنزيلها كلها في ملف PDF واحد')}</a></p></div>}
      <Filters lang={lang} path={path} keep={sort ? { sort } : undefined} items={[
        { name: 'q', label: say('Name or certificate number', 'الاسم أو رقم الشهادة'), value: f.q },
        { name: 'provider', label: say('Provider', 'المزوّد'), value: f.provider, options: who.map((p) => [p.id, p.name]) }, { name: 'course', label: say('Course', 'الدورة'), value: f.course, options: courses.map((c) => [c.id, c.title]) },
        { name: 'status', label: say('Status', 'الحالة'), value: status ?? '', options: certificateStatus.enumValues.map((v) => [v, certificateStatusText[v][lang]]) }, { name: 'paid', label: say('Payment', 'الدفع'), value: f.paid, options: [['yes', say('Paid', 'مدفوعة')], ['no', say('Not paid', 'غير مدفوعة')]] },
        { name: 'from', label: say('Issued from', 'صدرت من'), value: f.from, type: 'date' }, { name: 'to', label: say('Issued to', 'صدرت حتى'), value: f.to, type: 'date' },
      ]} />
      <p className="muted" role="status">{say(`Certificates: ${all.n}. CPD hours: ${Number(all.h ?? 0)}`, `الشهادات: ${all.n}. ساعات CPD: ${Number(all.h ?? 0)}`)}</p><ExportLinks lang={lang} list="certificates" query={{ ...f, sort }} />
      {rows.length ? <CertificateTable lang={lang} rows={rows} staff mail={mailReady()} by={{ path, query: f, sort }} /> : <p style={{ marginTop: '1rem' }}>{say('Nothing to show.', 'لا توجد شهادات هنا.')}</p>}
      <Pages lang={lang} path={path} query={{ ...f, sort }} page={page} total={all.n} />
    </div></section>
  );
}
