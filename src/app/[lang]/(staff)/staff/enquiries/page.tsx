import { and, desc, eq, inArray } from 'drizzle-orm';
import { setEnquiryStatus } from '@/actions/staff';
import { ActionForm, SelectField } from '@/components/ActionForm';
import { serviceBySlug } from '@/content/services';
import { db } from '@/db';
import { enquiries, enquiryStatus } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { salesKinds } from '@/lib/roles';
import { stamp } from '@/lib/stamp';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/enquiries');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { roles } = await requireStaff(lang, ['sales', 'administration']);
  const query = await searchParams;
  const status = enquiryStatus.enumValues.find((s) => s === one(query.status)) ?? 'new';
  const states: Record<string, string> = { new: say('New', 'جديد'), in_progress: say('In progress', 'قيد المتابعة'), closed: say('Closed', 'مغلق') };
  const kinds: Record<string, string> = { quotation: say('Quotation', 'عرض سعر'), question: say('Question', 'سؤال'), renewal: say('Renewal or change', 'تجديد أو تغيير'), record: say('Record or claim', 'سجل أو ادعاء'), complaint: say('Complaint', 'شكوى'), appeal: say('Appeal', 'تظلّم'), privacy: say('Personal data', 'بيانات شخصية') };
  const rows = await db().select().from(enquiries)
    .where(and(eq(enquiries.status, status), roles.includes('administration') ? undefined : inArray(enquiries.kind, [...salesKinds])))
    .orderBy(desc(enquiries.createdAt)).limit(200);
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Enquiries', 'الاستفسارات')}</h1>
      <nav className="tabs" aria-label={say('Status', 'الحالة')}><ul>{enquiryStatus.enumValues.map((s) => <li key={s}><a href={`?status=${s}`} aria-current={s === status ? 'page' : undefined}>{states[s]}</a></li>)}</ul></nav>
      {!rows.length && <p>{say('Nothing here.', 'لا يوجد شيء هنا.')}</p>}
      {rows.map((r) => (
        <article className="group" key={r.id}>
          <div className="stack"><h2><bdi>{r.name}</bdi></h2><p><a href={`mailto:${r.email}`}><bdi>{r.email}</bdi></a></p>
            <p className="muted">{kinds[r.kind]}<br />{stamp(r.createdAt, lang)}<br />{r.language === 'ar' ? say('Written in Arabic', 'مكتوبة بالعربية') : say('Written in English', 'مكتوبة بالإنجليزية')}</p>
            <ActionForm compact action={setEnquiryStatus.bind(null, lang, r.id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><SelectField name="status" label={say('Status', 'الحالة')} options={enquiryStatus.enumValues.map((s) => [s, states[s]])} defaultValue={r.status} /></ActionForm></div>
          <div className="stack">
            {(r.organisation || r.country || r.activityCount) && <p className="muted"><bdi>{[r.organisation, r.country, r.activityCount && say(`Activities: ${r.activityCount}`, `عدد الأنشطة: ${r.activityCount}`)].filter(Boolean).join(' / ')}</bdi></p>}
            {r.services.length > 0 && <p className="muted">{r.services.map((s) => serviceBySlug(s)?.name[lang] ?? say('Trainer certification', 'اعتماد المدربين')).join(say('; ', '؛ '))}</p>}
            <p dir="auto" style={{ whiteSpace: 'pre-wrap' }}>{r.message}</p>
          </div>
        </article>
      ))}
    </div></section>
  );
}
