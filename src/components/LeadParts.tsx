import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, isNull, or, gte } from 'drizzle-orm';
import Link from 'next/link';
import { addContact, addTask, changeTask, removeContact, type About } from '@/actions/crm';
import { db } from '@/db';
import { contactLog, tasks, users, type contactKind, type leadStage } from '@/db/schema';
import { words } from '@/lib/form';
import type { Lang, T } from '@/lib/i18n';
import { ownerChoices, staffList } from '@/lib/owners';
import { today } from '@/lib/providers';
import { seesAll } from '@/lib/tasks';
import { ActionForm, AreaField, Field, SelectField } from './ActionForm';
import { day } from './RecordResult';

const x = (en: string, ar: string): T => ({ en, ar });
export const stageNames: Record<(typeof leadStage.enumValues)[number], T> = { new: x('New', 'جديد'), contacted: x('Contacted', 'تم التواصل'), interested: x('Interested', 'مهتم'), proposal: x('Proposal sent', 'أُرسل العرض'), won: x('Deal closed', 'تمت الصفقة'), lost: x('Lost', 'لم تتم') };
export const kindText: Record<(typeof contactKind.enumValues)[number], T> = { note: x('Note', 'ملاحظة'), call: x('Call', 'اتصال'), meeting: x('Meeting', 'اجتماع'), whatsapp: x('WhatsApp', 'واتساب'), email: x('Email', 'بريد') };
export const telLink = (v: string) => `tel:${v.replace(/[^+\d]/g, '')}`;
/** WhatsApp needs the number with its country code and no plus sign. */
export const whatsApp = (v: string) => { const n = v.replace(/[^+\d]/g, '').replace(/^00/, '+'); return n.startsWith('+') ? `https://wa.me/${n.slice(1)}` : null; };
export function ContactLinks({ lang, email, phone }: { lang: Lang; email?: string | null; phone?: string | null }) {
  const say = words(lang); const wa = phone && whatsApp(phone);
  return <p className="contact">{email && <a href={`mailto:${email}`}><bdi>{email}</bdi></a>}{phone && <a href={telLink(phone)}>{say('Call ', 'اتصال ')}<bdi>{phone}</bdi></a>}{wa && <a href={wa} target="_blank" rel="noreferrer">WhatsApp</a>}</p>;
}

type Task = typeof tasks.$inferSelect; type Staff = Awaited<ReturnType<typeof staffList>>;
export function TaskItem({ lang, t, staff, link, mayChange }: { lang: Lang; t: Task; staff: Staff; link?: { href: string; text: string }; mayChange: boolean }) {
  const say = words(lang); const now = today(); const k = t.id.slice(0, 8); const late = !t.doneAt && t.dueOn < now;
  return <li className={`task${t.doneAt ? ' done' : ''}`}>{mayChange && <ActionForm compact lang={lang} action={changeTask.bind(null, lang, t.id)} submit={t.doneAt ? say('Reopen', 'إعادة فتح') : say('Done', 'تمّت')} busy="…" className={t.doneAt ? 'link-btn' : 'btn line'}><input type="hidden" name="do" value={t.doneAt ? 'undo' : 'done'} /></ActionForm>}
    <div><b dir="auto">{t.title}</b><br /><span className="muted"><span className={late ? 'late-date' : undefined}>{late ? say('Overdue: ', 'متأخرة: ') : ''}{day(t.dueOn, lang)}</span>. {staff.find((s) => s.id === t.assigneeId)?.name ?? say('Nobody', 'لا أحد')}{link && <>. <Link href={link.href}><bdi>{link.text}</bdi></Link></>}</span>
      {mayChange && !t.doneAt && <details className="sure"><summary>{say('Move or hand over', 'تغيير الموعد أو المكلّف')}</summary><ActionForm compact lang={lang} action={changeTask.bind(null, lang, t.id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><input type="hidden" name="do" value="save" /><Field id={`td-${k}`} name="dueOn" type="date" label={say('Due on', 'الموعد')} defaultValue={t.dueOn} /><SelectField id={`ta-${k}`} name="assignee" label={say('For', 'المكلّف')} options={ownerChoices(staff, t.assigneeId)} defaultValue={t.assigneeId ?? ''} /></ActionForm></details>}</div></li>;
}
export function TaskForm({ lang, staff, me, about }: { lang: Lang; staff: Staff; me: string; about: About }) {
  const say = words(lang);
  return <ActionForm lang={lang} action={addTask.bind(null, lang, about)} submit={say('Add task', 'إضافة المهمة')} busy="…" className="btn line" resetOnOk><input type="hidden" name="key" value={randomUUID()} /><Field id="task-title" name="title" label={say('What has to be done?', 'ما المطلوب؟')} maxLength={300} dir="auto" autoComplete="off" /><div className="pair"><Field id="task-due" name="dueOn" type="date" label={say('Due on', 'الموعد')} defaultValue={today()} /><SelectField id="task-who" name="assignee" label={say('For', 'المكلّف')} options={ownerChoices(staff, me)} defaultValue={me} /></div></ActionForm>;
}

/** Tasks, notes and calls about one company or one possible client. Clients never see this. */
export async function Desk({ lang, me, about }: { lang: Lang; me: { user: { id: string }; roles: string[]; full: boolean }; about: About }) {
  const say = words(lang); const mine = about.enquiry ? eq(tasks.enquiryId, about.enquiry) : eq(tasks.providerId, about.provider!); const logs = about.enquiry ? eq(contactLog.enquiryId, about.enquiry) : eq(contactLog.providerId, about.provider!);
  const [list, log, staff] = await Promise.all([db().select().from(tasks).where(and(mine, or(isNull(tasks.doneAt), gte(tasks.doneAt, new Date(Date.now() - 30 * 86_400_000))))).orderBy(desc(isNull(tasks.doneAt)), asc(tasks.dueOn)).limit(40), db().select({ l: contactLog, author: users.name }).from(contactLog).innerJoin(users, eq(users.id, contactLog.authorId)).where(logs).orderBy(desc(contactLog.happenedOn), desc(contactLog.createdAt)).limit(100), staffList()]);
  return <>
    <div className="group" id="tasks"><div className="stack"><h2>{say('Tasks', 'المهام')}</h2><p className="muted">{say('Whoever has the task gets an email on its day.', 'يصل بريد إلى المكلّف في يوم المهمة.')}</p></div><div className="stack">{list.length > 0 && <ul className="tasks">{list.map((t) => <TaskItem key={t.id} lang={lang} t={t} staff={staff} mayChange={seesAll(me) || t.assigneeId === me.user.id || t.createdBy === me.user.id} />)}</ul>}<details className="add" open={!list.length}><summary>{say('Add a task', 'إضافة مهمة')}</summary><TaskForm lang={lang} staff={staff} me={me.user.id} about={about} /></details></div></div>
    <div className="group" id="desk"><div className="stack"><h2>{say('Notes and calls', 'الملاحظات والاتصالات')}</h2><p className="muted">{say('Only staff see these.', 'يراها الموظفون فقط.')}</p></div><div className="stack">
      <ActionForm lang={lang} action={addContact.bind(null, lang, about)} submit={say('Save', 'حفظ')} busy="…" className="btn line" resetOnOk><input type="hidden" name="key" value={randomUUID()} /><AreaField id="log-body" name="body" label={say('What was said or agreed?', 'ما الذي قيل أو اتُّفق عليه؟')} rows={3} maxLength={3000} /><div className="three"><SelectField id="log-kind" name="kind" label={say('Type', 'النوع')} options={Object.entries(kindText).map(([k, v]) => [k, v[lang]])} defaultValue="note" /><Field id="log-on" name="happenedOn" type="date" label={say('Date', 'التاريخ')} defaultValue={today()} /><Field id="log-min" name="minutes" label={say('Minutes', 'الدقائق')} optional={say('(optional)', '(اختياري)')} inputMode="numeric" maxLength={3} dir="ltr" autoComplete="off" /></div></ActionForm>
      {log.length > 0 && <ul className="plain-list">{log.map(({ l, author }) => <li key={l.id}><b>{kindText[l.kind][lang]}</b> <span className="muted">{day(l.happenedOn, lang)}{l.minutes && say(`, ${l.minutes} minutes`, `، ${l.minutes} دقيقة`)}. <bdi>{author}</bdi></span><p dir="auto" style={{ whiteSpace: 'pre-wrap', margin: '.2rem 0' }}>{l.body}</p>{(l.authorId === me.user.id || me.full) && <ActionForm compact lang={lang} action={removeContact.bind(null, lang, l.id)} submit={say('Delete', 'حذف')} busy="…" className="link-btn" />}</li>)}</ul>}</div></div></>;
}
