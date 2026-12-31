import { and, count, desc, eq, gte, inArray, isNull, lt, lte, ne, sql } from 'drizzle-orm';
import Link from 'next/link';
import { takeFullAccess } from '@/actions/staff';
import { ActionForm } from '@/components/ActionForm';
import { StaffIcon } from '@/components/StaffIcon';
import { db } from '@/db';
import { accreditationRecords, applications, auditEvents, certificates, conversations, courseRequests, designs, enquiries, invoices, organisations, providerFiles, providers, resourceItems, siteTexts, staffMembers, tasks, users } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { waitingForStaff } from '@/lib/course-requests';
import { eventName } from '@/lib/event-names';
import { words } from '@/lib/form';
import { lateSql } from '@/lib/money';
import { one, read, type PageParams } from '@/lib/page';
import { addDays, RENEW_DAYS } from '@/lib/providers';
import { isFull, roleNames, salesKinds } from '@/lib/roles';
import { menuFor } from '@/lib/staff-pages';
import { stamp } from '@/lib/stamp';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'لوحة التحكم' : 'Dashboard' });
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { user, roles, full } = await requireStaff(lang);
  const has = (...need: string[]) => need.some((r) => (roles as string[]).includes(r));
  const d = db(); const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());
  const n = async (q: PromiseLike<{ n: number }[]>) => (await q)[0]?.n ?? 0;
  const staff = has('system') ? await d.select({ roles: staffMembers.roles, off: users.disabledAt }).from(staffMembers).innerJoin(users, eq(users.id, staffMembers.userId)) : [];
  const [newMail, states, clients, courses, texts, events] = await Promise.all([
    has('sales', 'administration') ? n(d.select({ n: count() }).from(enquiries).where(and(eq(enquiries.status, 'new'), has('administration') ? undefined : inArray(enquiries.kind, [...salesKinds])))) : 0,
    has('sales', 'finance', 'administration') ? d.select({ s: applications.status, n: count() }).from(applications).groupBy(applications.status) : [],
    has('sales', 'finance', 'administration') ? n(d.select({ n: count() }).from(organisations)) : 0,
    full ? n(d.select({ n: count() }).from(accreditationRecords).where(and(eq(accreditationRecords.status, 'active'), gte(accreditationRecords.expiresOn, today)))) : 0,
    has('administration', 'system') ? n(d.select({ n: count() }).from(siteTexts)) : 0,
    has('system') ? d.select({ e: auditEvents, who: users.name }).from(auditEvents).leftJoin(users, eq(users.id, auditEvents.actorId)).orderBy(desc(auditEvents.createdAt)).limit(6) : [],
  ]);
  const [stages, due, logos, ending, issued] = full ? await Promise.all([
    d.select({ s: providers.stage, n: count() }).from(providers).groupBy(providers.stage),
    n(d.select({ n: count() }).from(providers).where(and(eq(providers.payment, 'due'), eq(providers.active, true)))),
    n(d.select({ n: count() }).from(providerFiles).where(and(eq(providerFiles.kind, 'logo'), eq(providerFiles.approved, false)))),
    n(d.select({ n: count() }).from(providers).where(and(gte(providers.accreditedUntil, today), lte(providers.accreditedUntil, addDays(today, RENEW_DAYS))))),
    n(d.select({ n: count() }).from(certificates)),
  ]) : [[], 0, 0, 0, 0];
  const mine = has('sales', 'administration') ? await n(d.select({ n: count() }).from(enquiries).where(and(eq(enquiries.ownerId, user.id), ne(enquiries.status, 'closed')))) : 0;
  const overdue = has('finance') ? await n(d.select({ n: count() }).from(invoices).where(and(eq(invoices.kind, 'final'), isNull(invoices.cancelledAt), lateSql(today)))) : 0;
  const [logoAt] = logos ? await d.select({ p: providerFiles.providerId }).from(providerFiles).where(and(eq(providerFiles.kind, 'logo'), eq(providerFiles.approved, false))).orderBy(providerFiles.createdAt).limit(1) : [];
  const [myTasks, unread, asks] = await Promise.all([
    has('sales', 'finance', 'administration') ? n(d.select({ n: count() }).from(tasks).where(and(eq(tasks.assigneeId, user.id), isNull(tasks.doneAt), lte(tasks.dueOn, today)))) : 0,
    has('sales', 'finance', 'administration') ? n(d.select({ n: count() }).from(conversations).where(eq(conversations.staffUnread, true))) : 0,
    has('administration') ? n(d.select({ n: count() }).from(courseRequests).where(waitingForStaff)) : 0,
  ]);
  const [back, drawings] = full ? await Promise.all([n(d.select({ n: count() }).from(resourceItems).where(eq(resourceItems.state, 'returned'))), n(d.select({ n: count() }).from(designs).where(eq(designs.state, 'waiting')))]) : [0, 0];
  const stage = (s: string) => stages.find((x) => x.s === s)?.n ?? 0;
  const inState = (s: string) => states.find((x) => x.s === s)?.n ?? 0;
  const todo = [
    has('sales', 'finance', 'administration') && { href: '/tasks', n: myTasks, text: say('Your tasks for today or late', 'مهامك لليوم أو المتأخرة') },
    has('sales', 'finance', 'administration') && { href: '/messages?show=unread', n: unread, text: say('Unread messages', 'محادثات غير مقروءة') },
    has('administration') && { href: '/course-requests?state=waiting', n: asks, text: say('Course requests to answer', 'طلبات دورات بانتظار ردك') },
    back > 0 && { href: '/library/returned?state=returned', n: back, text: say('Returned documents to check', 'مستندات مُعادة للمراجعة') },
    drawings > 0 && { href: '/designs', n: drawings, text: say('Certificate designs to approve', 'تصاميم شهادات بانتظار الموافقة') },
    has('sales', 'administration') && { href: '/enquiries', n: newMail, text: say('New enquiries', 'استفسارات جديدة') },
    has('sales', 'administration') && { href: '/enquiries?status=all&owner=me', n: mine, text: say('Open enquiries assigned to you', 'استفسارات مفتوحة مسندة إليك') },
    has('sales', 'finance') && { href: '/applications?status=awaiting_quote', n: inState('awaiting_quote'), text: say('Waiting for a quotation', 'بانتظار عرض السعر') },
    has('administration') && { href: '/applications?status=submitted', n: inState('submitted'), text: say('Applications to check', 'طلبات تحتاج إلى فحص') },
    has('finance') && { href: '/invoices?state=overdue', n: overdue, text: say('Overdue invoices', 'فواتير متأخرة') },
    full && { href: '/providers?payment=due&active=yes', n: due, text: say('Providers who have not paid', 'مزوّدون لم يدفعوا') },
    full && { href: '/providers?ends=soon', n: ending, text: say('Accreditations ending within 90 days', 'اعتمادات تنتهي خلال 90 يوماً') },
    logos > 0 && { href: `/providers/${logoAt?.p}#files`, n: logos, text: say('Logos to approve', 'شعارات بانتظار الموافقة') },
  ].filter((x) => !!x);
  const facts: Record<string, string> = {
    '/clients': say(`Accounts: ${clients}`, `الحسابات: ${clients}`), '/providers': say(`Accredited: ${stage('accredited')} of ${stages.reduce((a, x) => a + x.n, 0)}`, `المعتمدون: ${stage('accredited')} من ${stages.reduce((a, x) => a + x.n, 0)}`), '/certificates': say(`Issued: ${issued}`, `الصادرة: ${issued}`), '/courses': say(`Current: ${courses}`, `السارية: ${courses}`),
    '/content': texts ? say(`Texts changed: ${texts}`, `نصوص معدّلة: ${texts}`) : '', '/people': say(`Active: ${staff.filter((s) => !s.off).length}`, `النشطون: ${staff.filter((s) => !s.off).length}`),
  };
  const mayTake = has('system') && !full && !staff.some((s) => !s.off && isFull(s.roles));
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Hello, ', 'مرحباً ')}<bdi>{user.name}</bdi></h1>
      <p className="muted">{full ? say('Full access', 'صلاحية كاملة') : roles.map((r) => roleNames[r][lang]).join(say(', ', '، '))}</p>
      {one((await searchParams).done) === 'full' && full && <p className="notice good" role="status">{say('Your account now has full access.', 'أصبح لحسابك صلاحية كاملة.')}</p>}
      {mayTake && <div className="notice take"><div><h2>{say('Get full access', 'احصل على الصلاحية الكاملة')}</h2>
        <p>{say('Your account manages staff only. Take full access to work with clients, applications, courses and content as well. This is offered once, while nobody else has it, and it is written in the activity log.', 'حسابك يدير الموظفين فقط. خذ الصلاحية الكاملة لإدارة العملاء والطلبات والدورات والمحتوى أيضاً. تظهر هذه الخطوة ما دام لا أحد يملكها، وتُكتب في سجل الأحداث.')}</p></div>
        <ActionForm compact lang={lang} action={takeFullAccess.bind(null, lang)} submit={say('Give me full access', 'امنحني الصلاحية الكاملة')} busy="…" /></div>}
      {todo.length > 0 && <ul className="todo">{todo.map((t) => <li key={t.href}><Link href={`/${lang}/staff${t.href}`} className={t.n ? 'some' : undefined}><b>{t.n}</b><span>{t.text}</span></Link></li>)}</ul>}
      {menuFor(roles).map((g) => <div className="dash" key={g.title.en}><h2>{g.title[lang]}</h2><ul>{g.pages.map((p) => (
        <li key={p.href}><Link href={`/${lang}/staff${p.href}`}><StaffIcon name={p.icon} /><span><b>{p.label[lang]}</b><span>{p.text[lang]}</span>{facts[p.href] && <span className="fact">{facts[p.href]}</span>}</span></Link></li>))}</ul></div>)}
      {events.length > 0 && <div className="dash"><h2>{say('Latest activity', 'آخر الأحداث')}</h2><ul className="plain-list">{events.map(({ e, who }) => <li key={e.id}><b><bdi>{who ?? say('Not signed in', 'غير مسجل')}</bdi></b>: {eventName(e.action, lang)} <span className="muted">{stamp(e.createdAt, lang)}</span></li>)}</ul></div>}
    </div></section>
  );
}
