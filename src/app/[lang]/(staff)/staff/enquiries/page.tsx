import { and, count, desc, eq, gte, ilike, inArray, isNull, lt, or } from 'drizzle-orm';
import { setEnquiryStatus } from '@/actions/staff';
import { ActionForm, SelectField } from '@/components/ActionForm';
import { Filters, isDay, likeText, PER_PAGE, pageOf, Pages, pick } from '@/components/Filters';
import { serviceBySlug } from '@/content/services';
import { db } from '@/db';
import { enquiries, enquiryKind, enquiryStatus, providers } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { ownerChoices, staffList } from '@/lib/owners';
import { one, read, type PageParams } from '@/lib/page';
import { addDays } from '@/lib/providers';
import { mayRead, salesKinds } from '@/lib/roles';
import { stamp } from '@/lib/stamp';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/enquiries');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { roles, user } = await requireStaff(lang, ['sales', 'administration']);
  const query = await searchParams;
  const status = enquiryStatus.enumValues.find((s) => s === one(query.status)) ?? (one(query.status) === 'all' ? 'all' : 'new'); const path = `/${lang}/staff/enquiries`;
  const f = { q: one(query.q).trim().slice(0, 80), kind: one(query.kind), owner: one(query.owner).slice(0, 60), from: isDay(one(query.from)), to: isDay(one(query.to)) }; const page = pageOf(one(query.page)); const kind = pick(f.kind, enquiryKind.enumValues);
  const states: Record<string, string> = { new: say('New', 'جديد'), in_progress: say('In progress', 'قيد المتابعة'), closed: say('Closed', 'مغلق') };
  const kinds: Record<string, string> = { quotation: say('Quotation', 'عرض سعر'), question: say('Question', 'سؤال'), renewal: say('Renewal or change', 'تجديد أو تغيير'), record: say('Record or claim', 'سجل أو ادعاء'), complaint: say('Complaint', 'شكوى'), appeal: say('Appeal', 'تظلّم'), privacy: say('Personal data', 'بيانات شخصية') };
  const where = and(status === 'all' ? undefined : eq(enquiries.status, status), roles.includes('administration') ? undefined : inArray(enquiries.kind, [...salesKinds]), kind && eq(enquiries.kind, kind),
    f.q ? or(...[enquiries.name, enquiries.email, enquiries.organisation, enquiries.message].map((c) => ilike(c, likeText(f.q)))) : undefined,
    f.owner === 'none' ? isNull(enquiries.ownerId) : f.owner ? eq(enquiries.ownerId, f.owner === 'me' ? user.id : f.owner) : undefined,
    f.from ? gte(enquiries.createdAt, new Date(f.from)) : undefined, f.to ? lt(enquiries.createdAt, new Date(addDays(f.to, 1))) : undefined);
  const [rows, [all], staff] = await Promise.all([
    db().select({ e: enquiries, referrer: providers.name }).from(enquiries).leftJoin(providers, eq(providers.referralCode, enquiries.referral)).where(where).orderBy(desc(enquiries.createdAt), desc(enquiries.id)).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db().select({ n: count() }).from(enquiries).where(where), staffList()]);
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Enquiries', 'الاستفسارات')}</h1>
      <nav className="tabs" aria-label={say('Status', 'الحالة')}><ul>{[...enquiryStatus.enumValues, 'all'].map((s) => <li key={s}><a href={`?${new URLSearchParams([['status', s], ...Object.entries(f).filter(([, v]) => v)])}`} aria-current={s === status ? 'page' : undefined}>{states[s] ?? say('All', 'الكل')}</a></li>)}</ul></nav>
      <Filters lang={lang} path={path} keep={{ status }} items={[
        { name: 'q', label: say('Name, email, company or words', 'الاسم أو البريد أو الشركة أو كلمة'), value: f.q }, { name: 'kind', label: say('Subject', 'الموضوع'), value: kind ?? '', options: Object.entries(kinds).filter(([k]) => mayRead(roles, k)) },
        { name: 'owner', label: say('Responsible staff', 'الموظف المسؤول'), value: f.owner, options: [['me', say('Me', 'أنا')], ['none', say('Nobody', 'لا أحد')], ...ownerChoices(staff, f.owner)] },
        { name: 'from', label: say('From', 'من تاريخ'), value: f.from, type: 'date' }, { name: 'to', label: say('To', 'إلى تاريخ'), value: f.to, type: 'date' }]} />
      <p className="muted" role="status">{say(`Messages found: ${all.n}`, `عدد الرسائل: ${all.n}`)}</p>
      {!rows.length && <p>{say('Nothing here.', 'لا يوجد شيء هنا.')}</p>}
      {rows.map(({ e: r, referrer }) => (
        <article className="group" key={r.id}>
          <div className="stack"><h2><bdi>{r.name}</bdi></h2><p><a href={`mailto:${r.email}`}><bdi>{r.email}</bdi></a></p>
            <p className="muted">{kinds[r.kind]}<br />{stamp(r.createdAt, lang)}<br />{r.language === 'ar' ? say('Written in Arabic', 'مكتوبة بالعربية') : say('Written in English', 'مكتوبة بالإنجليزية')}</p>
            <ActionForm compact action={setEnquiryStatus.bind(null, lang, r.id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><SelectField name="status" label={say('Status', 'الحالة')} id={`st-${r.id}`} options={enquiryStatus.enumValues.map((s) => [s, states[s]])} defaultValue={r.status} /><SelectField name="owner" id={`ow-${r.id}`} label={say('Responsible staff', 'الموظف المسؤول')} empty={say('Nobody', 'لا أحد')} options={ownerChoices(staff, r.ownerId)} defaultValue={r.ownerId ?? ''} /></ActionForm></div>
          <div className="stack">
            {(r.organisation || r.country || r.activityCount) && <p className="muted"><bdi>{[r.organisation, r.country, r.activityCount && say(`Activities: ${r.activityCount}`, `عدد الأنشطة: ${r.activityCount}`)].filter(Boolean).join(' / ')}</bdi></p>}
            {r.referral && <p className="muted">{referrer ? <>{say('Referred by ', 'بإحالة من ')}<bdi>{referrer}</bdi> (<bdi>{r.referral}</bdi>)</> : <>{say('Referral code not recognised: ', 'كود إحالة غير معروف: ')}<bdi>{r.referral}</bdi></>}</p>}
            {r.services.length > 0 && <p className="muted">{r.services.map((s) => serviceBySlug(s)?.name[lang] ?? say('Trainer certification', 'اعتماد المدربين')).join(say('; ', '؛ '))}</p>}
            <p dir="auto" style={{ whiteSpace: 'pre-wrap' }}>{r.message}</p>
          </div>
        </article>
      ))}
      <Pages lang={lang} path={path} query={{ status, ...f }} page={page} total={all.n} />
    </div></section>
  );
}
