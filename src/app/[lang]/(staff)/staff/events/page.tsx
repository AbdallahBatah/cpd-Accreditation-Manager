import { and, count, desc, eq, gte, ilike, lt, or, sql } from 'drizzle-orm';
import { Filters, isDay, likeText, PER_PAGE, pageOf, Pages } from '@/components/Filters';
import { db } from '@/db';
import { auditEvents, users } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { eventName, eventOptions } from '@/lib/event-names';
import { words } from '@/lib/form';
import { staffList } from '@/lib/owners';
import { one, read, type PageParams } from '@/lib/page';
import { addDays } from '@/lib/providers';
import { stamp } from '@/lib/stamp';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/events');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  await requireStaff(lang, ['system']);
  const s = await searchParams; const f = { q: one(s.q).trim().slice(0, 80), who: one(s.who).slice(0, 60), action: one(s.action).slice(0, 60), from: isDay(one(s.from)), to: isDay(one(s.to)) }; const page = pageOf(one(s.page)); const path = `/${lang}/staff/events`;
  const where = and(f.who ? eq(auditEvents.actorId, f.who) : undefined, f.action ? eq(auditEvents.action, f.action) : undefined, f.from ? gte(auditEvents.createdAt, new Date(f.from)) : undefined, f.to ? lt(auditEvents.createdAt, new Date(addDays(f.to, 1))) : undefined,
    f.q ? or(ilike(users.email, likeText(f.q)), ilike(users.name, likeText(f.q)), sql`${auditEvents.detail}::text ilike ${likeText(f.q)}`, sql`exists (select 1 from app_users s where s.id = ${auditEvents.subjectId} and s.email ilike ${likeText(f.q)})`) : undefined);
  const [[all], staff] = await Promise.all([db().select({ n: count() }).from(auditEvents).leftJoin(users, eq(users.id, auditEvents.actorId)).where(where), staffList()]);
  const rows = await db().select({ e: auditEvents, who: users.email, subject: sql<string | null>`(select s.email from app_users s where s.id = ${auditEvents.subjectId})` })
    .from(auditEvents).leftJoin(users, eq(users.id, auditEvents.actorId)).where(where).orderBy(desc(auditEvents.createdAt), desc(auditEvents.id)).limit(PER_PAGE).offset((page - 1) * PER_PAGE);
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Activity log', 'سجل الأحداث')}</h1>
      <p style={{ marginBottom: '1.6rem' }}>{say('Newest first. Nobody can edit or delete events from here.', 'الأحدث أولاً. لا يمكن لأحد تعديل الأحداث أو حذفها من هنا.')}</p>
      <Filters lang={lang} path={path} items={[
        { name: 'q', label: say('Company, name or email', 'الشركة أو الاسم أو البريد'), value: f.q }, { name: 'who', label: say('Staff member', 'الموظف'), value: f.who, options: staff.map((x) => [x.id, x.name]) }, { name: 'action', label: say('What happened', 'الحدث'), value: f.action, options: eventOptions(lang) },
        { name: 'from', label: say('From', 'من تاريخ'), value: f.from, type: 'date' }, { name: 'to', label: say('To', 'إلى تاريخ'), value: f.to, type: 'date' }]} />
      <p className="muted" role="status">{say(`Events found: ${all.n}`, `عدد الأحداث: ${all.n}`)}</p>
      <div className="scroll" tabIndex={0} role="region" aria-label={say('Activity log', 'سجل الأحداث')}><table>
        <thead><tr><th>{say('When', 'الوقت')}</th><th>{say('Who', 'من')}</th><th>{say('What', 'ماذا')}</th><th>{say('Details', 'التفاصيل')}</th></tr></thead>
        <tbody>{rows.map(({ e, who, subject }) => <tr key={e.id}><td>{stamp(e.createdAt, lang)}</td><td><bdi>{who ?? say('Not signed in', 'غير مسجل')}</bdi></td><td>{eventName(e.action, lang)}</td><td dir="ltr" className="muted">{[subject !== who && subject, e.detail && Object.entries(e.detail).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.map((i) => (typeof i === 'object' ? i[lang] : i)).join(', ') : String(v)}`).join('; ')].filter(Boolean).join(' / ')}</td></tr>)}</tbody>
      </table></div>
      <Pages lang={lang} path={path} query={f} page={page} total={all.n} />
    </div></section>
  );
}
