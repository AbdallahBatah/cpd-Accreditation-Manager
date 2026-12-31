import { and, asc, eq, gte, inArray } from 'drizzle-orm';
import Link from 'next/link';
import { savePublicPage } from '@/actions/public-page';
import { ActionForm, AreaField, Tick } from '@/components/ActionForm';
import { Badge } from '@/components/Badge';
import { Dates, SaleForm } from '@/components/OfferParts';
import { db } from '@/db';
import { accreditationRecords, sessionsOnOffer } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { providerOf, today } from '@/lib/providers';
import { providerPath } from '@/lib/public-pages';
import { currentStatus } from '@/lib/records';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'صفحتي العامة' : 'My public page' });
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const { organisation, membership } = await requireClient(lang); const p = await providerOf(organisation.id); const may = ['owner', 'editor'].includes(membership.role); const open = p?.stage === 'accredited' && p.number;
  const courses = open ? (await db().select().from(accreditationRecords).where(eq(accreditationRecords.providerId, p.id)).orderBy(asc(accreditationRecords.title))).filter((c) => currentStatus(c.status, c.expiresOn) === 'active') : [];
  const dates = courses.length ? await db().select().from(sessionsOnOffer).where(and(inArray(sessionsOnOffer.recordId, courses.map((c) => c.id)), gte(sessionsOnOffer.endsOn, today()))).orderBy(asc(sessionsOnOffer.startsOn)) : [];
  return <section className="band sheet"><div className="wrap"><h1 className="acct-title">{say('My public page', 'صفحتي العامة')}</h1>
    {!open ? <p>{say('Your page, badge and course dates open here once you are accredited.', 'تُفتح صفحتك وشارتك ومواعيد دوراتك هنا بعد حصولك على الاعتماد.')}</p> : !may ? <p>{say('Only the account owner or an editor can change this page.', 'يستطيع صاحب الحساب أو المحرر فقط تعديل هذه الصفحة.')}</p> : <>
      <p>{p.listed && p.active ? <Link href={`/${lang}${providerPath(p.number!)}`} target="_blank">{say('Open my page as visitors see it', 'افتح صفحتي كما يراها الزوار')}</Link> : say('Your page is hidden now. Tick the box below to show it.', 'صفحتك مخفية الآن. فعّل المربع أدناه لإظهارها.')}</p>
      <div className="group"><div className="stack"><h2>{say('About you', 'نبذة عنك')}</h2><p className="muted">{say('Your logo comes from Files and logo. ', 'يأتي شعارك من صفحة الملفات والشعار. ')}<Link href={`/${lang}/account/library`}>{say('Change it', 'تغييره')}</Link></p></div>
        <ActionForm lang={lang} action={savePublicPage.bind(null, lang)} submit={say('Save', 'حفظ')} busy="…"><AreaField name="about" label={say('In English', 'بالإنجليزية')} defaultValue={p.about ?? ''} rows={4} maxLength={1500} /><AreaField name="aboutAr" label={say('In Arabic', 'بالعربية')} defaultValue={p.aboutAr ?? ''} rows={4} maxLength={1500} /><Tick name="listed" defaultChecked={p.listed}>{say('Show my page, courses and dates to the public', 'إظهار صفحتي ودوراتي ومواعيدي للجمهور')}</Tick><div className="gap" /></ActionForm></div>
      <div className="group" id="badge"><h2>{p.kind === 'individual' ? say('Your trainer badge', 'شارة المدرب الخاصة بك') : say('Your accreditation badge', 'شارة اعتمادك')}</h2><Badge lang={lang} number={p.number!} name={p.name} /></div>
      <div className="block"><h2>{say('Courses, prices and dates', 'الدورات والأسعار والمواعيد')}</h2>{courses.length ? courses.map((c) => <div className="group" key={c.id}><h3><bdi>{c.title}</bdi></h3><div className="stack"><Dates lang={lang} course={c} list={dates.filter((x) => x.recordId === c.id)} /><details className="add"><summary>{say('Price, booking page and description', 'السعر وصفحة الحجز والوصف')}</summary><SaleForm lang={lang} course={c} /></details></div></div>) : <p>{say('No current courses.', 'لا توجد دورات سارية.')}</p>}</div></>}
  </div></section>;
}
