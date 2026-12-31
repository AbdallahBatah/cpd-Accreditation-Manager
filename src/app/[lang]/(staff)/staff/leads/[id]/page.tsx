import { and, asc, desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { moveLead } from '@/actions/crm';
import { ActionForm, Field, SelectField } from '@/components/ActionForm';
import { LeadForm } from '@/components/LeadForm';
import { ContactLinks, Desk, stageNames } from '@/components/LeadParts';
import { serviceBySlug } from '@/content/services';
import { db } from '@/db';
import { auditEvents, enquiries, leadStage, providers, users } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { isId } from '@/lib/applications';
import { words } from '@/lib/form';
import type { Stage } from '@/lib/leads';
import { ownerChoices, staffList } from '@/lib/owners';
import { one, read, type PageParams } from '@/lib/page';
import { salesKinds } from '@/lib/roles';
import { staffTitle } from '@/lib/staff-pages';
import { stamp } from '@/lib/stamp';

export const generateMetadata = staffTitle('/leads');
export default async function Page({ params, searchParams }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const { id } = await params; const say = words(lang); const me = await requireStaff(lang, ['sales', 'administration']);
  const [e] = isId(id) ? await db().select().from(enquiries).where(eq(enquiries.id, id)) : []; if (!e || !(salesKinds as readonly string[]).includes(e.kind)) notFound();
  const [staff, companies, moves] = await Promise.all([staffList(), db().select({ id: providers.id, name: providers.name, org: providers.organisationId }).from(providers).orderBy(asc(providers.name)), db().select({ e: auditEvents, who: users.name }).from(auditEvents).leftJoin(users, eq(users.id, auditEvents.actorId)).where(and(eq(auditEvents.subjectId, id), eq(auditEvents.action, 'lead.stage'))).orderBy(desc(auditEvents.createdAt)).limit(20)]);
  const company = companies.find((c) => c.id === e.providerId); const to = company && (me.full ? `/${lang}/staff/providers/${company.id}` : company.org ? `/${lang}/staff/clients/${company.org}` : null);
  return <section className="band sheet"><div className="wrap">
    <p><Link href={`/${lang}/staff/leads`}>{say('All leads', 'كل العملاء المحتملين')}</Link></p>
    <h1 className="acct-title"><bdi>{e.organisation ?? e.name}</bdi></h1><p><span className={`status ${e.stage === 'won' ? 'active' : e.stage === 'lost' ? '' : 'plainly'}`}>{stageNames[e.stage][lang]}</span> {e.organisation && <bdi className="muted">{e.name}</bdi>} {to && <Link href={to}>{say('Company file', 'ملف الشركة')}</Link>}</p>
    <ContactLinks lang={lang} email={e.email} phone={e.phone} />
    {one((await searchParams).done) === '1' && <p className="notice good" role="status">{say('Added. Set a task below so it is not forgotten.', 'تمت الإضافة. ضع مهمة أدناه حتى لا يُنسى.')}</p>}
    <div className="group" id="stage"><div className="stack"><h2>{say('Stage', 'المرحلة')}</h2>{moves.length > 0 && <ul className="plain-list">{moves.map(({ e: m, who }) => <li key={m.id} className="muted">{stageNames[(m.detail as { to?: Stage }).to ?? 'new']?.[lang]}. <bdi>{who}</bdi>, {stamp(m.createdAt, lang)}</li>)}</ul>}</div>
      <ActionForm key={e.stage} lang={lang} action={moveLead.bind(null, lang, id)} submit={say('Move', 'نقل')} busy="…"><SelectField id="m-stage" name="stage" label={say('Where does it stand now?', 'أين وصل الآن؟')} options={leadStage.enumValues.map((s) => [s, stageNames[s][lang]])} defaultValue={e.stage} /><Field id="m-why" name="lostReason" label={say('Reason, if it was lost', 'السبب، إذا لم تتم الصفقة')} optional={say('(only for "Lost")', '(لمرحلة «لم تتم» فقط)')} defaultValue={e.lostReason ?? ''} maxLength={300} dir="auto" autoComplete="off" /></ActionForm></div>
    <Desk lang={lang} me={me} about={{ enquiry: id }} />
    <div className="group"><div className="stack"><h2>{say('What they asked for', 'ما طلبه')}</h2><p className="muted">{stamp(e.createdAt, lang)}<br />{e.addedBy ? say('Added by staff', 'أضافه موظف') : say('From the website', 'من الموقع')}</p></div><div className="stack">{e.services.length > 0 && <p className="muted">{e.services.map((s) => serviceBySlug(s)?.name[lang] ?? s).join(say('; ', '؛ '))}</p>}{e.activityCount && <p>{say(`Activities: ${e.activityCount}`, `عدد الأنشطة: ${e.activityCount}`)}</p>}<p dir="auto" style={{ whiteSpace: 'pre-wrap' }}>{e.message}</p></div></div>
    <div className="group"><h2>{say('Details', 'البيانات')}</h2><LeadForm lang={lang} lead={e} staff={ownerChoices(staff, e.ownerId)} companies={companies.map((c) => [c.id, c.name])} me={me.user.id} /></div>
  </div></section>;
}
