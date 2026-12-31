import { desc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { auditEvents, users } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { eventName } from '@/lib/event-names';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { stamp } from '@/lib/stamp';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/events');
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  await requireStaff(lang, ['system']);
  const rows = await db().select({ e: auditEvents, who: users.email, subject: sql<string | null>`(select s.email from app_users s where s.id = ${auditEvents.subjectId})` })
    .from(auditEvents).leftJoin(users, eq(users.id, auditEvents.actorId)).orderBy(desc(auditEvents.createdAt)).limit(200);
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Activity log', 'سجل الأحداث')}</h1>
      <p style={{ marginBottom: '1.6rem' }}>{say('The latest 200 events. Nobody can edit or delete them from here.', 'آخر 200 حدث. لا يمكن لأحد تعديلها أو حذفها من هنا.')}</p>
      <div className="scroll" tabIndex={0} role="region" aria-label={say('Activity log', 'سجل الأحداث')}><table>
        <thead><tr><th>{say('When', 'الوقت')}</th><th>{say('Who', 'من')}</th><th>{say('What', 'ماذا')}</th><th>{say('Details', 'التفاصيل')}</th></tr></thead>
        <tbody>{rows.map(({ e, who, subject }) => <tr key={e.id}><td>{stamp(e.createdAt, lang)}</td><td><bdi>{who ?? say('Not signed in', 'غير مسجل')}</bdi></td><td>{eventName(e.action, lang)}</td><td dir="ltr" className="muted">{[subject !== who && subject, e.detail && Object.entries(e.detail).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.map((i) => (typeof i === 'object' ? i[lang] : i)).join(', ') : String(v)}`).join('; ')].filter(Boolean).join(' / ')}</td></tr>)}</tbody>
      </table></div>
    </div></section>
  );
}
