import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import Link from 'next/link';
import { moveLead } from '@/actions/crm';
import { ActionForm } from '@/components/ActionForm';
import { ExportLinks } from '@/components/ExportLinks';
import { Filters } from '@/components/Filters';
import { LeadForm } from '@/components/LeadForm';
import { stageNames } from '@/components/LeadParts';
import { day } from '@/components/RecordResult';
import { countryName, countryOptions, isCountry } from '@/content/countries';
import { db } from '@/db';
import { enquiries, leadStage, tasks } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { leadFilter, openStages, type Stage } from '@/lib/leads';
import { money, pence } from '@/lib/money';
import { ownerChoices, staffList } from '@/lib/owners';
import { read, type PageParams } from '@/lib/page';
import { today } from '@/lib/providers';
import { staffTitle } from '@/lib/staff-pages';

const PER_STAGE = 40;
export const generateMetadata = staffTitle('/leads');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const { user } = await requireStaff(lang, ['sales', 'administration']); const { f, stage, where } = leadFilter(await searchParams, user.id); const path = `/${lang}/staff/leads`; const shown: Stage[] = stage ? [stage] : leadStage.enumValues;
  const [sums, staff, ...columns] = await Promise.all([
    db().select({ stage: enquiries.stage, currency: sql<string | null>`case when ${enquiries.value} is null then null else ${enquiries.currency} end`, n: sql<number>`count(*)::int`, value: sql<string | null>`sum(${enquiries.value})` }).from(enquiries).where(where).groupBy(enquiries.stage, sql`2`), staffList(),
    ...shown.map((s) => db().select().from(enquiries).where(and(where, eq(enquiries.stage, s))).orderBy(desc(enquiries.stageAt)).limit(PER_STAGE))]);
  const ids = columns.flat().map((e) => e.id); const next = ids.length ? await db().select({ id: tasks.enquiryId, due: sql<string>`min(${tasks.dueOn})` }).from(tasks).where(and(inArray(tasks.enquiryId, ids), isNull(tasks.doneAt))).groupBy(tasks.enquiryId).orderBy(asc(tasks.enquiryId)) : []; const now = today();
  const total = (s: Stage) => sums.filter((x) => x.stage === s).reduce((n, x) => n + x.n, 0); const worth = (s: Stage) => sums.filter((x) => x.stage === s && x.value).map((x) => money(pence(x.value!), x.currency ?? 'GBP', lang)).join(say(', ', '، '));
  const won = total('won'), lost = total('lost');
  return <section className="band sheet"><div className="wrap">
    <div className="title-line"><h1 className="acct-title">{say('Leads and sales stages', 'العملاء المحتملون ومراحل البيع')}</h1><a className="btn" href="#add">{say('Add a lead', 'إضافة عميل محتمل')}</a></div>
    <Filters lang={lang} path={path} items={[{ name: 'q', label: say('Name, company, phone or words', 'الاسم أو الشركة أو الهاتف أو كلمة'), value: f.q }, { name: 'stage', label: say('Stage', 'المرحلة'), value: stage ?? '', options: leadStage.enumValues.map((s) => [s, stageNames[s][lang]]) }, { name: 'owner', label: say('Responsible staff', 'الموظف المسؤول'), value: f.owner, options: [['me', say('Me', 'أنا')], ['none', say('Nobody', 'لا أحد')], ...ownerChoices(staff, f.owner)] }, { name: 'country', label: say('Country', 'البلد'), value: f.country, options: countryOptions(lang) }, { name: 'from', label: say('Added from', 'أُضيف من'), value: f.from, type: 'date' }, { name: 'to', label: say('To', 'إلى'), value: f.to, type: 'date' }]} />
    <p className="muted">{won + lost > 0 && say(`Closed deals: ${Math.round((won / (won + lost)) * 100)}% of those decided.`, `الصفقات التي تمت: ${Math.round((won / (won + lost)) * 100)}% مما حُسم.`)}</p><ExportLinks lang={lang} list="leads" query={f} />
    <div className="board" tabIndex={0} role="region" aria-label={say('Sales stages', 'مراحل البيع')}>{shown.map((s, i) => <section key={s} className={`stage ${s}`}><h2>{stageNames[s][lang]} <span>{total(s)}</span></h2>{worth(s) && <p className="muted"><bdi>{worth(s)}</bdi></p>}
      <ul>{columns[i].map((e) => { const due = next.find((x) => x.id === e.id)?.due; const to = openStages[openStages.indexOf(s) + 1] ?? (s === 'proposal' ? 'won' as Stage : undefined); return <li key={e.id}><Link href={`${path}/${e.id}`}><b><bdi>{e.organisation ?? e.name}</bdi></b></Link><span className="muted">{e.organisation && <bdi>{e.name}</bdi>}{e.country && isCountry(e.country) && <> {countryName(e.country, lang)}</>}</span>{e.value && <b className="amount"><bdi>{money(pence(e.value), e.currency ?? 'GBP', lang)}</bdi></b>}<span className="muted">{staff.find((x) => x.id === e.ownerId)?.name ?? say('Nobody responsible', 'بلا مسؤول')}</span>{due && <span className={due < now ? 'late-date' : 'muted'}>{say('Task: ', 'مهمة: ')}{day(due, lang)}</span>}
        {to && openStages.includes(s) && <ActionForm compact lang={lang} action={moveLead.bind(null, lang, e.id)} submit={say(`Move to ${stageNames[to].en}`, `نقل إلى: ${stageNames[to].ar}`)} busy="…" className="link-btn"><input type="hidden" name="stage" value={to} /></ActionForm>}</li>; })}</ul>
      {total(s) > PER_STAGE && <p><Link href={`${path}?stage=${s}`}>{say(`${total(s) - PER_STAGE} more. Use the filters or Excel.`, `بقي ${total(s) - PER_STAGE}. استخدم الفلاتر أو Excel.`)}</Link></p>}</section>)}</div>
    <div className="group" id="add"><div className="stack"><h2>{say('Add a lead', 'إضافة عميل محتمل')}</h2><p className="muted">{say('For someone who called, wrote on WhatsApp or met you. Messages from the website appear here by themselves.', 'لمن اتصل أو راسلك على واتساب أو قابلته. أما رسائل الموقع فتظهر هنا وحدها.')}</p></div><LeadForm lang={lang} staff={ownerChoices(staff, user.id)} me={user.id} /></div>
  </div></section>;
}
