import { and, asc, count, desc, eq, ilike, isNotNull, or, sql } from 'drizzle-orm';
import Link from 'next/link';
import { Chat } from '@/components/Chat';
import { ExportLinks } from '@/components/ExportLinks';
import { likeText, PER_PAGE, pageOf, Pages } from '@/components/Filters';
import { ContactLinks, Desk } from '@/components/LeadParts';
import { ActiveTag, StageTag } from '@/components/ProviderParts';
import { db } from '@/db';
import { conversations, providers } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { isId } from '@/lib/applications';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { staffTitle } from '@/lib/staff-pages';
import { stamp } from '@/lib/stamp';

export const generateMetadata = staffTitle('/messages');
/** Every conversation on one side and the open one on the other. */
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const me = await requireStaff(lang, ['sales', 'finance', 'administration']); const s = await searchParams; const path = `/${lang}/staff/messages`;
  const q = one(s.q).trim().slice(0, 80), show = ['unread', 'mine'].includes(one(s.show)) ? one(s.show) : '', open = isId(one(s.c)) ? one(s.c) : '', page = pageOf(one(s.page));
  // A search also finds companies nobody has written to yet.
  const where = and(q ? or(...[providers.name, providers.nameAr, providers.email, providers.contactName, providers.number].map((c) => ilike(c, likeText(q)))) : show ? undefined : isNotNull(conversations.providerId), show === 'unread' ? eq(conversations.staffUnread, true) : show === 'mine' ? eq(providers.ownerId, me.user.id) : undefined);
  const latest = sql<string | null>`(select case when m.kind = 'call' then 'call' else left(m.body, 90) end from conversation_messages m where m.provider_id = ${providers.id} and m.kind <> 'internal' order by m.created_at desc limit 1)`;
  const [rows, [all], [p], [unread]] = await Promise.all([
    db().select({ p: providers, c: conversations, latest }).from(providers).leftJoin(conversations, eq(conversations.providerId, providers.id)).where(where).orderBy(desc(sql`coalesce(${conversations.staffUnread}, false)`), sql`${conversations.lastAt} desc nulls last`, asc(providers.name)).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db().select({ n: count() }).from(providers).leftJoin(conversations, eq(conversations.providerId, providers.id)).where(where), open ? db().select().from(providers).where(eq(providers.id, open)) : [], db().select({ n: count() }).from(conversations).where(eq(conversations.staffUnread, true))]);
  const to = (more: Record<string, string>) => `${path}?${new URLSearchParams(Object.entries({ q, show, ...more }).filter(([, v]) => v))}`; const name = (x: typeof providers.$inferSelect) => (lang === 'ar' && x.nameAr) || x.name;
  const file = p && (me.full ? `/${lang}/staff/providers/${p.id}` : p.organisationId ? `/${lang}/staff/clients/${p.organisationId}` : null);
  return <section className="band sheet"><div className="wrap"><h1 className="acct-title">{say('Messages', 'المحادثات')}{unread.n > 0 && <span className="count">{unread.n}</span>}</h1>
    <div className={`inbox${p ? ' open' : ''}`}><aside aria-label={say('Conversations', 'قائمة المحادثات')}>
      <form method="get" role="search" className="inbox-search"><label htmlFor="ib-q" className="sr-only">{say('Search all companies', 'ابحث في كل الشركات')}</label><input id="ib-q" name="q" type="search" defaultValue={q} placeholder={say('Search all companies', 'ابحث في كل الشركات')} maxLength={80} dir="auto" /><button className="btn line">{say('Search', 'بحث')}</button></form>
      <nav className="tabs" aria-label={say('Show', 'عرض')}><ul>{[['', say('All', 'الكل')], ['unread', say('Unread', 'غير مقروءة')], ['mine', say('My companies', 'شركاتي')]].map(([k, t]) => <li key={k}><Link href={`${path}${k ? `?show=${k}` : ''}`} aria-current={!q && show === k ? 'page' : undefined}>{t}</Link></li>)}</ul></nav>
      {rows.length ? <ul className="threads">{rows.map((r) => <li key={r.p.id} className={r.c?.staffUnread ? 'unread' : undefined}><Link href={to({ c: r.p.id, page: page > 1 ? String(page) : '' })} aria-current={r.p.id === open ? 'true' : undefined}><b><bdi>{name(r.p)}</bdi></b>{r.c?.staffUnread && <span className="sr-only">{say('Unread', 'غير مقروءة')}</span>}{r.latest && <span dir="auto">{r.latest === 'call' ? say('Call arranged', 'موعد مكالمة') : r.latest}</span>}{r.c && <small>{stamp(r.c.lastAt, lang)}</small>}</Link></li>)}</ul> : <p>{q ? say('No company matches.', 'لا توجد شركة مطابقة.') : say('No conversations yet. Search for a company to write to it.', 'لا توجد محادثات بعد. ابحث عن شركة لمراسلتها.')}</p>}
      <Pages lang={lang} path={path} query={{ q, show }} page={page} total={all.n} /></aside>
      <div className="thread">{p ? <><p className="back"><Link href={to({})}>{say('Back to the list', 'العودة إلى القائمة')}</Link></p><div className="title-line"><h2><bdi>{name(p)}</bdi></h2>{file && <Link href={file}>{say('Company file', 'ملف الشركة')}</Link>}</div><p><StageTag p={p} lang={lang} /> <ActiveTag p={p} lang={lang} /></p><ContactLinks lang={lang} email={p.email} phone={p.phone} />
        {!p.organisationId && <p className="notice">{say('This company has no account yet, so it cannot read messages. You can still call it or keep notes.', 'لا يوجد حساب لهذه الشركة بعد، فلن تقرأ الرسائل. يمكنك الاتصال بها أو كتابة ملاحظات.')}</p>}
        <Chat key={p.id} lang={lang} providerId={p.id} staff name={name(p)} /><ExportLinks lang={lang} list="conversation" query={{ provider: p.id }} /></> : <p className="muted">{say('Choose a conversation.', 'اختر محادثة.')}</p>}</div></div>
    {p && <Desk key={`d${p.id}`} lang={lang} me={me} about={{ provider: p.id }} />}</div></section>;
}
