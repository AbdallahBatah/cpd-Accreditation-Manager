import { randomUUID } from 'node:crypto';
import { and, desc, eq, ne } from 'drizzle-orm';
import { markRead, sendMessage } from '@/actions/chat';
import { db } from '@/db';
import { conversations, messages, users } from '@/db/schema';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { stamp } from '@/lib/stamp';
import { ActionForm, AreaField, Field } from './ActionForm';
import { CallTime, ChatLive, LocalTime } from './ChatLive';

const MOST = 200;
/** One company's conversation, seen from the staff or from the company. */
export async function Chat({ lang, providerId, staff, name, may = true }: { lang: Lang; providerId: string; staff: boolean; name: string; may?: boolean }) {
  const say = words(lang); const target = staff ? providerId : null;
  const [[c], found] = await Promise.all([db().select().from(conversations).where(eq(conversations.providerId, providerId)),
    db().select({ m: messages, author: users.name }).from(messages).innerJoin(users, eq(users.id, messages.authorId)).where(and(eq(messages.providerId, providerId), staff ? undefined : ne(messages.kind, 'internal'))).orderBy(desc(messages.createdAt)).limit(MOST)]);
  const rows = found.reverse(); const key = randomUUID();
  return <div className="chat">
    <ChatLive last={rows.at(-1)?.m.id ?? ''} unread={!!(staff ? c?.staffUnread : c?.clientUnread)} read={markRead.bind(null, lang, target)} label={say(`Conversation with ${name}`, `المحادثة مع ${name}`)}>
      {!rows.length && <p className="muted">{say('No messages yet.', 'لا توجد رسائل بعد.')}</p>}
      {rows.map(({ m, author }) => <article key={m.id} className={`msg ${m.kind === 'internal' ? 'inside' : m.fromStaff === staff ? 'mine' : 'theirs'}`}>
        <p className="who"><b><bdi>{author}</bdi></b>{m.fromStaff && !staff && ' · International CPD'}{m.kind === 'internal' && say(' · staff only', ' · للموظفين فقط')}</p>
        {m.kind === 'call' && <p className="call"><b>{say('Call: ', 'مكالمة: ')}<LocalTime iso={m.callAt!.toISOString()} lang={lang} /></b>{m.link && <> <a href={m.link} target="_blank" rel="noreferrer">{say('Join', 'انضم')} (<bdi>{new URL(m.link).host}</bdi>)</a></>}</p>}
        {m.body && <p dir="auto" className="words">{m.body}</p>}<p className="muted when">{stamp(m.createdAt, lang)}</p></article>)}
    </ChatLive>
    {may ? <>
      <ActionForm lang={lang} action={sendMessage.bind(null, lang, target)} submit={say('Send', 'إرسال')} busy="…" resetOnOk><input type="hidden" name="key" value={key} /><AreaField id="msg-body" name="body" label={say('Your message', 'رسالتك')} rows={3} maxLength={4000} /></ActionForm>
      <div className="chat-more"><details className="add"><summary>{say('Arrange a call', 'ترتيب مكالمة')}</summary><ActionForm lang={lang} action={sendMessage.bind(null, lang, target)} submit={say('Send the call time', 'إرسال موعد المكالمة')} busy="…" className="btn line" resetOnOk><input type="hidden" name="kind" value="call" /><CallTime id="msg-when" label={say('When', 'الموعد')} hint={say('In your own time. Each reader sees it in theirs.', 'بتوقيتك أنت، ويراه كل قارئ بتوقيته.')} /><Field id="msg-link" name="link" label={say('Meeting link', 'رابط الاجتماع')} optional={say('(optional)', '(اختياري)')} hint={say('From Google Meet, Zoom, Teams or similar', 'من Google Meet أو Zoom أو Teams أو غيرها')} maxLength={500} dir="ltr" autoComplete="off" /><AreaField id="msg-note" name="body" label={say('What about?', 'الموضوع')} optional={say('(optional)', '(اختياري)')} rows={2} maxLength={1000} /></ActionForm></details>
        {staff && <details className="add"><summary>{say('Note for staff only', 'ملاحظة للموظفين فقط')}</summary><ActionForm lang={lang} action={sendMessage.bind(null, lang, target)} submit={say('Add note', 'إضافة الملاحظة')} busy="…" className="btn line" resetOnOk><input type="hidden" name="kind" value="internal" /><AreaField id="msg-in" name="body" label={say('The client does not see this', 'لا يراها العميل')} rows={2} maxLength={4000} /></ActionForm></details>}</div></>
      : <p className="muted">{say('Your role can read messages but not write them.', 'تستطيع قراءة الرسائل من دون الكتابة.')}</p>}</div>;
}
