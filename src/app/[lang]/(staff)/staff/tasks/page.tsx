import { asc, count, desc, eq } from 'drizzle-orm';
import { ExportLinks } from '@/components/ExportLinks';
import { Filters, PER_PAGE, pageOf, Pages } from '@/components/Filters';
import { TaskForm, TaskItem } from '@/components/LeadParts';
import { db } from '@/db';
import { enquiries, providers, tasks } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { ownerChoices, staffList } from '@/lib/owners';
import { one, read, type PageParams } from '@/lib/page';
import { staffTitle } from '@/lib/staff-pages';
import { taskFilter, taskStates } from '@/lib/tasks';

export const generateMetadata = staffTitle('/tasks');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const me = await requireStaff(lang, ['sales', 'finance', 'administration']); const s = await searchParams; const { f, state, all, where } = taskFilter(s, me); const path = `/${lang}/staff/tasks`; const page = pageOf(one(s.page));
  const [rows, [n], staff] = await Promise.all([db().select({ t: tasks, company: providers.name, org: providers.organisationId, lead: enquiries.name, leadOrg: enquiries.organisation }).from(tasks).leftJoin(providers, eq(providers.id, tasks.providerId)).leftJoin(enquiries, eq(enquiries.id, tasks.enquiryId)).where(where).orderBy(state === 'done' ? desc(tasks.doneAt) : asc(tasks.dueOn), asc(tasks.createdAt)).limit(PER_PAGE).offset((page - 1) * PER_PAGE), db().select({ n: count() }).from(tasks).where(where), staffList()]);
  const names = { open: say('To do', 'المطلوبة'), late: say('Overdue', 'المتأخرة'), today: say('Today', 'اليوم'), coming: say('Coming', 'القادمة'), done: say('Finished', 'المنجزة') };
  return <section className="band sheet"><div className="wrap"><h1 className="acct-title">{say('Tasks', 'المهام')}</h1>
    <nav className="tabs" aria-label={say('Status', 'الحالة')}><ul>{taskStates.map((x) => <li key={x}><a href={`?${new URLSearchParams({ state: x, who: f.who, q: f.q })}`} aria-current={x === state ? 'page' : undefined}>{names[x]}</a></li>)}</ul></nav>
    <Filters lang={lang} path={path} keep={{ state }} items={[{ name: 'q', label: say('Words in the task', 'كلمة في المهمة'), value: f.q }, { name: 'who', label: say('For', 'المكلّف'), value: f.who, options: [['me', say('Me', 'أنا')], ['given', say('Given by me to others', 'كلّفت بها غيري')], ...(all ? [['all', say('Everyone', 'الجميع')], ['none', say('Nobody', 'لا أحد')], ...ownerChoices(staff, f.who).filter(([id]) => id !== me.user.id)] as [string, string][] : [])] }]} />
    <p className="muted" role="status">{say(`Tasks: ${n.n}`, `عدد المهام: ${n.n}`)}</p><ExportLinks lang={lang} list="tasks" query={{ ...f, state }} />
    {rows.length ? <ul className="tasks">{rows.map(({ t, company, org, lead, leadOrg }) => <TaskItem key={t.id} lang={lang} t={t} staff={staff} mayChange link={t.enquiryId ? { href: `/${lang}/staff/leads/${t.enquiryId}`, text: leadOrg ?? lead ?? '' } : t.providerId ? { href: me.full ? `/${lang}/staff/providers/${t.providerId}` : org ? `/${lang}/staff/clients/${org}` : `/${lang}/staff/messages?c=${t.providerId}`, text: company ?? '' } : undefined} />)}</ul> : <p>{say('Nothing here.', 'لا يوجد شيء هنا.')}</p>}
    <Pages lang={lang} path={path} query={{ ...f, state }} page={page} total={n.n} />
    <div className="group"><h2>{say('Add a task', 'إضافة مهمة')}</h2><TaskForm lang={lang} staff={staff} me={me.user.id} about={{}} /></div></div></section>;
}
