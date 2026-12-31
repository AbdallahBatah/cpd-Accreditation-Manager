import { count, desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { ExportLinks } from '@/components/ExportLinks';
import { Filters, PER_PAGE, pageOf, Pages } from '@/components/Filters';
import { db } from '@/db';
import { courseRequests, courseRequestState, providers } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { requestFilter } from '@/lib/request-filter';
import { requestText } from '@/lib/course-requests';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { staffTitle } from '@/lib/staff-pages';
import { stamp } from '@/lib/stamp';

export const generateMetadata = staffTitle('/course-requests');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); await requireStaff(lang, ['administration', 'finance']); const s = await searchParams; const { f, where } = requestFilter(s); const page = pageOf(one(s.page)); const path = `/${lang}/staff/course-requests`;
  const [rows, [n], who] = await Promise.all([db().select({ r: courseRequests, name: providers.name }).from(courseRequests).innerJoin(providers, eq(providers.id, courseRequests.providerId)).where(where).orderBy(desc(courseRequests.createdAt)).limit(PER_PAGE).offset((page - 1) * PER_PAGE), db().select({ n: count() }).from(courseRequests).innerJoin(providers, eq(providers.id, courseRequests.providerId)).where(where), db().selectDistinct({ id: providers.id, name: providers.name }).from(providers).innerJoin(courseRequests, eq(courseRequests.providerId, providers.id)).orderBy(providers.name)]);
  return <section className="band sheet"><div className="wrap"><h1 className="acct-title">{say('Course requests', 'طلبات الدورات')}</h1><p>{say('New courses that providers sent from their accounts.', 'دورات جديدة أرسلها المزوّدون من حساباتهم.')}</p>
    <Filters lang={lang} path={path} items={[{ name: 'q', label: say('Course or company', 'الدورة أو الشركة'), value: f.q }, { name: 'state', label: say('Status', 'الحالة'), value: f.state, options: [['waiting', say('Waiting for us', 'بانتظار ردنا')], ...courseRequestState.enumValues.map((v): [string, string] => [v, requestText[v][lang]])] }, { name: 'provider', label: say('Provider', 'المزوّد'), value: f.provider, options: who.map((p) => [p.id, p.name]) }]} />
    <p className="muted" role="status">{say(`Requests: ${n.n}`, `عدد الطلبات: ${n.n}`)}</p><ExportLinks lang={lang} list="course-requests" query={f} />
    {rows.length ? <div className="scroll" tabIndex={0} role="region" aria-label={say('Course requests', 'طلبات الدورات')}><table><thead><tr><th>{say('Course', 'الدورة')}</th><th>{say('Provider', 'المزوّد')}</th><th>{say('Hours', 'الساعات')}</th><th>{say('Status', 'الحالة')}</th><th>{say('Sent', 'الإرسال')}</th></tr></thead><tbody>{rows.map(({ r, name }) => <tr key={r.id}><td><b><Link href={`${path}/${r.id}`}><bdi>{r.title}</bdi></Link></b></td><td><bdi>{name}</bdi></td><td>{Number(r.hours)}</td><td><span className={`status ${r.state === 'active' ? 'active' : r.state === 'sent' ? 'suspended' : 'plainly'}`}>{requestText[r.state][lang]}</span></td><td>{stamp(r.createdAt, lang)}</td></tr>)}</tbody></table></div> : <p>{say('Nothing here.', 'لا يوجد شيء هنا.')}</p>}
    <Pages lang={lang} path={path} query={f} page={page} total={n.n} /></div></section>;
}
