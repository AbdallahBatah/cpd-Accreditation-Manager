import 'server-only';
import { and, asc, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { categoryName } from '@/components/ApplicationParts';
import { kindText, stageNames } from '@/components/LeadParts';
import { statusText as recordText } from '@/components/RecordResult';
import { countryName, isCountry } from '@/content/countries';
import { serviceBySlug } from '@/content/services';
import { db } from '@/db';
import { accreditationRecords, activities, agreements, applications, applicationStatus, auditEvents, certificates, contactLog, courseRequests, enquiries, invoices, memberships, messages, organisations, providers, resourceItems, resources, staffMembers, surveys, tasks, users } from '@/db/schema';
import { requireClient, requireFull, requireStaff } from './access';
import { agreementFilter, agreementText } from './agreements';
import { statusText } from './applications';
import { audit } from './audit';
import { certificateStatusText } from './certificates';
import { collected } from './collected';
import { eventName } from './event-names';
import { type Asked, applicationFilter, certificateFilter, clientFilter, courseFilter, enquiryFilter, eventFilter, invoiceFilter, providerFilter } from './filters';
import { words } from './form';
import type { Lang } from './i18n';
import { leadFilter } from './leads';
import { LEARNER_COOKIE, readPass } from './learners';
import { statementOf } from './statement';
import { invoiceState, lateSql, methodText, moneyAccess, moneyOf, plainAmount, paidOf, pence, stateText, chargeText } from './money';
import { staffList } from './owners';
import { performance } from './performance';
import { paymentText, providerOf, stageText, today } from './providers';
import { currentStatus } from './records';
import { moneyReport } from './report';
import { isFull, roleNames } from './roles';
import { audienceText, sectionText, useText } from '@/content/resource-list';
import { itemFilter, itemText, resourceFilter } from './resources';
import { requestFilter } from './request-filter';
import { requestText } from './course-requests';
import { sorted } from './sorting';
import { stamp } from './stamp';
import type { Cell, Column, Section, Sheets } from './table-files';
import { taskFilter } from './tasks';

type Maker = (lang: Lang, s: Asked) => Promise<Sheets>;
const MOST = 20_000;
const c = (label: string, weight = 1, kind?: Column['kind']): Column => ({ label, weight, kind });
const one = (title: string, columns: Column[], rows: Cell[][]): Sheets => ({ title, sections: [{ title, columns, rows }] });
const pounds = (p: number) => p / 100;
const on = (d: Date | null) => d?.toISOString().slice(0, 10);
const place = (v: string | null | undefined, lang: Lang) => (v && isCountry(v) ? countryName(v, lang) : v ?? '');

type Cert = typeof certificates.$inferSelect;
const certificateSheet = (lang: Lang, rows: Cert[], provider = true): Section => {
  const say = words(lang);
  return { title: say('Certificates', 'الشهادات'), columns: [c(say('Number', 'الرقم'), 1.5), c(say('Learner', 'المتدرب'), 1.6), c(say('Email', 'البريد'), 1.6), c(say('Course', 'الدورة'), 2), ...(provider ? [c(say('Provider', 'المزوّد'), 1.4)] : []), c(say('Hours', 'الساعات'), 0.7, 'number'), c(say('Days', 'الأيام'), 0.5, 'number'), c(say('Started', 'البدء'), 0.95, 'date'), c(say('Finished', 'الانتهاء'), 0.95, 'date'), c(say('Issued', 'الإصدار'), 0.95, 'date'), c(say('Time', 'الوقت'), 0.6), c(say('Status', 'الحالة'), 0.8)],
    rows: rows.map((r) => [r.number, r.learner, r.learnerEmail, r.title, ...(provider ? [r.provider] : []), r.hours ? Number(r.hours) : null, r.days, r.startedOn, r.completedOn, r.issuedOn, new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone: 'Europe/London' }).format(r.createdAt), certificateStatusText[r.status][lang]]) };
};
type Rec = typeof accreditationRecords.$inferSelect;
const courseSheet = (lang: Lang, rows: { r: Rec; provider?: string; n: number }[], provider = true): Section => {
  const say = words(lang);
  return { title: say('Courses', 'الدورات'), columns: [c(say('Reference', 'الرقم المرجعي'), 1.3), c(say('Course', 'الدورة'), 2.2), ...(provider ? [c(say('Provider', 'المزوّد'), 1.6)] : []), c(say('Category', 'الفئة'), 1.5), c(say('Hours', 'الساعات'), 0.7, 'number'), c(say('From', 'من'), 0.95, 'date'), c(say('Until', 'حتى'), 0.95, 'date'), c(say('Status', 'الحالة'), 0.8), c(say('Certificates', 'الشهادات'), 0.8, 'number')],
    rows: rows.map(({ r, provider: p, n }) => [r.reference, r.title, ...(provider ? [p] : []), categoryName(r.category, lang), r.cpdHours ? Number(r.cpdHours) : null, r.issuedOn, r.expiresOn, recordText[currentStatus(r.status, r.expiresOn)][lang], n]) };
};
const countOf = sql<number>`(select count(*)::int from learner_certificates ic where ic.record_id = "accreditation_records"."id")`;
const billSheet = (lang: Lang, rows: { number: string; name?: string; kind: string; issuedOn: string; dueOn: string | null; currency: string; total: string; paid: number; state: keyof typeof stateText }[], names: boolean): Section => {
  const say = words(lang);
  return { title: say('Invoices', 'الفواتير'), columns: [c(say('Number', 'الرقم'), 1.2), ...(names ? [c(say('Company', 'الشركة'), 2)] : []), c(say('Type', 'النوع'), 0.8), c(say('Issued', 'صدرت'), 0.9, 'date'), c(say('Due', 'تستحق'), 0.9, 'date'), c(say('Currency', 'العملة'), 0.6), c(say('Total', 'الإجمالي'), 1, 'amount'), c(say('Paid', 'المدفوع'), 1, 'amount'), c(say('Left', 'المتبقي'), 1, 'amount'), c(say('Status', 'الحالة'), 1)],
    rows: rows.map((i) => [i.number, ...(names ? [i.name] : []), i.kind === 'final' ? say('Final', 'نهائية') : say('Proforma', 'مبدئية'), i.issuedOn, i.dueOn, i.currency, pounds(pence(i.total)), pounds(i.paid), i.kind === 'final' && i.state !== 'cancelled' ? pounds(Math.max(0, pence(i.total) - i.paid)) : 0, stateText[i.state][lang]]) };
};
type Paid = { paidOn: string; amount: string; currency: string; method: keyof typeof methodText; reference: string | null; invoiceId: string | null };
const paidSheet = (lang: Lang, rows: (Paid & { name?: string })[], bills: Map<string, string>, names: boolean): Section => {
  const say = words(lang);
  return { title: say('Payments', 'الدفعات'), columns: [c(say('Date', 'التاريخ'), 0.9, 'date'), ...(names ? [c(say('Company', 'الشركة'), 2)] : []), c(say('Currency', 'العملة'), 0.6), c(say('Amount', 'المبلغ'), 1, 'amount'), c(say('Method', 'الطريقة'), 1), c(say('Invoice', 'الفاتورة'), 1.2), c(say('Reference', 'المرجع'), 1.4)],
    rows: rows.map((p) => [p.paidOn, ...(names ? [p.name] : []), p.currency, pounds(pence(p.amount)), methodText[p.method][lang], p.invoiceId ? bills.get(p.invoiceId) : '', p.reference]) };
};
const logSheet = (lang: Lang, rows: { l: typeof contactLog.$inferSelect; author: string }[]): Section => { const say = words(lang); return { title: say('Notes and calls', 'الملاحظات والاتصالات'), columns: [c(say('Date', 'التاريخ'), 0.7, 'date'), c(say('Type', 'النوع'), 0.7), c(say('Minutes', 'الدقائق'), 0.6, 'number'), c(say('By', 'بواسطة'), 1), c(say('Text', 'النص'), 4)], rows: rows.map(({ l, author }) => [l.happenedOn, kindText[l.kind][lang], l.minutes, author, l.body]) }; };

const requestSheet = (lang: Lang, rows: { r: typeof courseRequests.$inferSelect; name?: string }[]): Section => { const say = words(lang); const names = rows.some((x) => x.name); return { title: say('Course requests', 'طلبات الدورات'), columns: [c(say('Course', 'الدورة'), 2.4), ...(names ? [c(say('Provider', 'المزوّد'), 1.7)] : []), c(say('Category', 'الفئة'), 1.6), c(say('Hours', 'الساعات'), 0.7, 'number'), c(say('Learners', 'المتدربون'), 0.8, 'number'), c(say('Status', 'الحالة'), 1.1), c(say('Sent', 'الإرسال'), 0.9, 'date'), c(say('Last change', 'آخر تغيير'), 0.9, 'date')], rows: rows.map(({ r, name }) => [r.title, ...(names ? [name] : []), categoryName(r.category, lang), Number(r.hours), r.learners, requestText[r.state][lang], on(r.createdAt), on(r.changedAt)]) }; };

export const makers: Record<string, Maker> = {
  async providers(lang, s) {
    const say = words(lang); const { user } = await requireFull(lang); const staff = await staffList();
    const rows = await db().select().from(providers).where(providerFilter(s, user.id).where).orderBy(...sorted(s, 'providers', desc(providers.createdAt), asc(providers.name)).order).limit(MOST);
    const courses = new Map((await db().select({ id: accreditationRecords.providerId, n: sql<number>`count(*)::int` }).from(accreditationRecords).groupBy(accreditationRecords.providerId)).map((x) => [x.id, x.n])), certs = new Map((await db().select({ id: certificates.providerId, n: sql<number>`count(*)::int` }).from(certificates).groupBy(certificates.providerId)).map((x) => [x.id, x.n]));
    return one(say('Providers', 'المزوّدون'), [c(say('Number', 'رقم الاعتماد'), 1.2), c(say('Name', 'الاسم'), 1.8), c(say('Country', 'البلد'), 1), c(say('Contact', 'جهة الاتصال'), 1.2), c(say('Email', 'البريد'), 1.7), c(say('Phone', 'الهاتف'), 1.1), c(say('Stage', 'المرحلة'), 1), c(say('Active', 'نشط'), 0.6), c(say('Payment', 'الدفع'), 0.8), c(say('Accredited until', 'معتمد حتى'), 0.95, 'date'), c(say('Courses', 'الدورات'), 0.65, 'number'), c(say('Certificates', 'الشهادات'), 0.75, 'number'), c(say('Responsible', 'المسؤول'), 1)],
      rows.map((p) => [p.number, (lang === 'ar' && p.nameAr) || p.name, place(p.country, lang), p.contactName, p.email, p.phone, stageText[p.stage][lang], p.active ? say('Yes', 'نعم') : say('No', 'لا'), ['applied', 'rejected'].includes(p.stage) ? '' : paymentText[p.payment][lang], p.accreditedUntil, courses.get(p.id) ?? 0, certs.get(p.id) ?? 0, staff.find((x) => x.id === p.ownerId)?.name]));
  },
  async courses(lang, s) {
    await requireFull(lang);
    const rows = await db().select({ r: accreditationRecords, provider: providers.name, n: countOf }).from(accreditationRecords).innerJoin(providers, eq(providers.id, accreditationRecords.providerId)).where(courseFilter(s).where).orderBy(...sorted(s, 'courses', desc(accreditationRecords.createdAt)).order).limit(MOST);
    return { title: words(lang)('Accredited courses', 'الدورات المعتمدة'), sections: [courseSheet(lang, rows)] };
  },
  async certificates(lang, s) {
    await requireFull(lang);
    return { title: words(lang)('Certificates', 'الشهادات'), sections: [certificateSheet(lang, await db().select().from(certificates).where(certificateFilter(s).where).orderBy(...sorted(s, 'certificates', desc(certificates.createdAt), asc(certificates.learner)).order).limit(MOST))] };
  },
  async enquiries(lang, s) {
    const say = words(lang); const { roles, user } = await requireStaff(lang, ['sales', 'administration']); const staff = await staffList();
    const rows = await db().select().from(enquiries).where(enquiryFilter(s, roles, user.id).where).orderBy(desc(enquiries.createdAt)).limit(MOST);
    const states: Record<string, string> = { new: say('New', 'جديد'), in_progress: say('In progress', 'قيد المتابعة'), closed: say('Closed', 'مغلق') };
    return one(say('Enquiries', 'الاستفسارات'), [c(say('Received', 'الاستلام'), 0.9, 'date'), c(say('Name', 'الاسم'), 1.3), c(say('Email', 'البريد'), 1.7), c(say('Company', 'الشركة'), 1.3), c(say('Country', 'البلد'), 0.9), c(say('Services', 'الخدمات'), 1.5), c(say('Status', 'الحالة'), 0.8), c(say('Responsible', 'المسؤول'), 1), c(say('Message', 'الرسالة'), 3)],
      rows.map((e) => [on(e.createdAt), e.name, e.email, e.organisation, place(e.country, lang), e.services.map((x) => serviceBySlug(x)?.name[lang] ?? x).join(', '), states[e.status], staff.find((x) => x.id === e.ownerId)?.name, e.message]));
  },
  async leads(lang, s) {
    const say = words(lang); const { user } = await requireStaff(lang, ['sales', 'administration']); const staff = await staffList();
    const rows = await db().select().from(enquiries).where(leadFilter(s, user.id).where).orderBy(desc(enquiries.stageAt)).limit(MOST);
    return one(say('Sales stages', 'مراحل البيع'), [c(say('Stage', 'المرحلة'), 1), c(say('Name', 'الاسم'), 1.4), c(say('Company', 'الشركة'), 1.5), c(say('Email', 'البريد'), 1.7), c(say('Phone', 'الهاتف'), 1.1), c(say('Country', 'البلد'), 0.9), c(say('Currency', 'العملة'), 0.6), c(say('Value', 'القيمة'), 0.9, 'amount'), c(say('Responsible', 'المسؤول'), 1), c(say('Added', 'الإضافة'), 0.9, 'date'), c(say('Moved', 'آخر نقل'), 0.9, 'date'), c(say('Reason lost', 'سبب الخسارة'), 1.4)],
      rows.map((e) => [stageNames[e.stage][lang], e.name, e.organisation, e.email, e.phone, place(e.country, lang), e.value ? e.currency : '', e.value ? Number(e.value) : null, staff.find((x) => x.id === e.ownerId)?.name, on(e.createdAt), on(e.stageAt), e.lostReason]));
  },
  async tasks(lang, s) {
    const say = words(lang); const me = await requireStaff(lang, ['sales', 'finance', 'administration']); const staff = await staffList();
    const rows = await db().select({ t: tasks, company: providers.name, lead: enquiries.name }).from(tasks).leftJoin(providers, eq(providers.id, tasks.providerId)).leftJoin(enquiries, eq(enquiries.id, tasks.enquiryId)).where(taskFilter(s, me).where).orderBy(asc(tasks.dueOn)).limit(MOST);
    return one(say('Tasks', 'المهام'), [c(say('Task', 'المهمة'), 3), c(say('Due', 'الموعد'), 0.9, 'date'), c(say('For', 'المكلّف'), 1.2), c(say('About', 'بخصوص'), 1.6), c(say('Finished', 'أُنجزت'), 0.9, 'date')], rows.map(({ t, company, lead }) => [t.title, t.dueOn, staff.find((x) => x.id === t.assigneeId)?.name, company ?? lead, on(t.doneAt)]));
  },
  async applications(lang, s) {
    const say = words(lang); const { user } = await requireStaff(lang, ['sales', 'finance', 'administration']); const staff = await staffList(); const status = applicationStatus.enumValues.find((x) => x !== 'draft' && x === s.status);
    const rows = await db().select({ a: applications, o: organisations, owner: providers.ownerId, n: sql<number>`count(${activities.id})::int`, categories: sql<string[] | null>`array_agg(distinct ${activities.category}) filter (where ${activities.id} is not null)` }).from(applications).innerJoin(organisations, eq(organisations.id, applications.organisationId)).leftJoin(activities, and(eq(activities.applicationId, applications.id), isNull(activities.removedAt))).leftJoin(providers, eq(providers.organisationId, organisations.id))
      .where(and(ne(applications.status, 'draft'), status && eq(applications.status, status), applicationFilter(s, user.id).matches)).groupBy(applications.id, organisations.id, providers.id).orderBy(asc(applications.number)).limit(MOST);
    return one(say('Applications', 'الطلبات'), [c(say('Number', 'الرقم'), 0.7, 'number'), c(say('Client', 'العميل'), 2), c(say('Country', 'البلد'), 1), c(say('Status', 'الحالة'), 1.3), c(say('Activities', 'الأنشطة'), 0.7, 'number'), c(say('Categories', 'الفئات'), 2.6), c(say('Responsible', 'المسؤول'), 1), c(say('Sent', 'الإرسال'), 0.9, 'date'), c(say('Last change', 'آخر تغيير'), 0.9, 'date')],
      rows.map(({ a, o, owner, n, categories }) => [a.number, o.legalName, place(o.country, lang), statusText[a.status].name[lang], n, (categories ?? []).map((x) => categoryName(x, lang)).join(', '), staff.find((x) => x.id === owner)?.name, on(a.submittedAt), on(a.updatedAt)]));
  },
  async clients(lang, s) {
    const say = words(lang); const { user } = await requireStaff(lang, ['sales', 'finance', 'administration']); const staff = await staffList();
    const rows = await db().select({ o: organisations, p: providers, name: users.name, email: users.email, ok: users.emailVerified, off: users.disabledAt }).from(organisations).innerJoin(memberships, and(eq(memberships.organisationId, organisations.id), eq(memberships.role, 'owner'), isNull(memberships.revokedAt))).innerJoin(users, eq(users.id, memberships.userId)).leftJoin(providers, eq(providers.organisationId, organisations.id)).where(clientFilter(s, user.id).where).orderBy(...sorted(s, 'clients', desc(organisations.createdAt)).order).limit(MOST);
    return one(say('Client accounts', 'حسابات العملاء'), [c(say('Client', 'العميل'), 1.9), c(say('Type', 'النوع'), 0.8), c(say('Country', 'البلد'), 1), c(say('Owner', 'صاحب الحساب'), 1.3), c(say('Email', 'البريد'), 1.8), c(say('Phone', 'الهاتف'), 1.1), c(say('Registration', 'التسجيل'), 1), c(say('Stage', 'المرحلة'), 1), c(say('Invitation', 'الدعوة'), 0.9), c(say('Responsible', 'المسؤول'), 1), c(say('Opened', 'الفتح'), 0.9, 'date')],
      rows.map(({ o, p, name, email, ok, off }) => [o.legalName, o.kind === 'organisation' ? say('Organisation', 'مؤسسة') : say('Individual', 'فرد'), place(o.country, lang), name, email, o.phone, o.registrationNumber, p ? stageText[p.stage][lang] : '', off ? say('Removed', 'أُلغيت') : ok ? say('Accepted', 'قُبلت') : say('Waiting', 'لم تُقبل'), staff.find((x) => x.id === p?.ownerId)?.name, on(o.createdAt)]));
  },
  async balances(lang, s) {
    const say = words(lang); await requireStaff(lang, ['finance']); const { rows, name } = await collected(s, lang);
    return one(say('Balances', 'أرصدة الشركات'), [c(say('Company', 'الشركة'), 2.4), c(say('Currency', 'العملة'), 0.7), c(say('Accreditation', 'الاعتماد'), 1, 'amount'), c(say('Total to collect', 'إجمالي المطلوب'), 1, 'amount'), c(say('Paid', 'المدفوع'), 1, 'amount'), c(say('Left', 'المتبقي'), 1, 'amount'), c(say('Overdue', 'المتأخر'), 1, 'amount'), c(say('Last payment', 'آخر دفعة'), 1, 'date')],
      rows.flatMap((e) => e.list.map((b) => [name.get(e.id), b.currency, pounds(b.fee), pounds(b.total), pounds(b.paid), pounds(b.owed), pounds(b.late), e.last])));
  },
  async payments(lang, s) {
    await requireStaff(lang, ['finance']); const { shown, name, numbers } = await collected(s, lang);
    return { title: words(lang)('Payments received', 'الدفعات المستلمة'), sections: [paidSheet(lang, shown.slice(0, MOST).map((p) => ({ ...p, name: name.get(p.providerId) })), new Map(numbers.map((n) => [n.id, n.number])), true)] };
  },
  async invoices(lang, s) {
    await requireStaff(lang, ['finance']);
    const rows = await db().select({ i: invoices, paid: paidOf, late: lateSql(today()) }).from(invoices).where(invoiceFilter(s).where).orderBy(...sorted(s, 'invoices', desc(invoices.createdAt)).order).limit(MOST);
    return { title: words(lang)('Invoices', 'الفواتير'), sections: [billSheet(lang, rows.map(({ i, paid, late }) => ({ ...i, name: i.buyer.name, paid: pence(paid), state: invoiceState(i, pence(paid), late) })), true)] };
  },
  async people(lang) {
    const say = words(lang); await requireStaff(lang, ['system']);
    const rows = await db().select({ u: users, roles: staffMembers.roles, last: sql<Date | null>`(select max(a.created_at) from audit_events a where a.actor_id = ${users.id} and a.action = 'sign_in.succeeded')`.mapWith((v) => (v ? new Date(v) : null)) }).from(staffMembers).innerJoin(users, eq(users.id, staffMembers.userId)).orderBy(asc(users.name));
    return one(say('Staff', 'الموظفون'), [c(say('Name', 'الاسم'), 1.5), c(say('Email', 'البريد'), 2), c(say('Status', 'الحالة'), 1.2), c(say('Roles', 'الأدوار'), 2.4), c(say('Last sign-in', 'آخر دخول'), 1.3)],
      rows.map(({ u, roles, last }) => [u.name, u.email, u.disabledAt ? say('Access removed', 'أُلغي وصوله') : !u.emailVerified ? say('Invitation not accepted', 'لم يقبل الدعوة') : !u.twoFactorEnabled ? say('Phone not connected', 'لم يربط الهاتف') : say('Active', 'نشط'), isFull(roles) ? say('Full access', 'صلاحية كاملة') : roles.map((r) => roleNames[r][lang]).join(', '), last ? stamp(last, lang) : say('Never', 'لم يدخل')]));
  },
  async events(lang, s) {
    const say = words(lang); await requireStaff(lang, ['system']);
    const rows = await db().select({ e: auditEvents, who: users.email }).from(auditEvents).leftJoin(users, eq(users.id, auditEvents.actorId)).where(eventFilter(s).where).orderBy(desc(auditEvents.createdAt)).limit(MOST);
    return one(say('Activity log', 'سجل الأحداث'), [c(say('When', 'الوقت'), 1.2), c(say('Who', 'من'), 1.7), c(say('What', 'ماذا'), 1.8), c(say('Details', 'التفاصيل'), 4)], rows.map(({ e, who }) => [stamp(e.createdAt, lang), who ?? say('Not signed in', 'غير مسجل'), eventName(e.action, lang), e.detail ? Object.entries(e.detail).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`).join('; ') : '']));
  },
  async report(lang, s) {
    const say = words(lang); await requireStaff(lang, ['finance']); const year = /^20\d\d$/.test(String(s.year)) ? String(s.year) : today().slice(0, 4); const r = await moneyReport(year);
    return { title: say(`Money report ${year}`, `التقرير المالي ${year}`), sections: [
      { title: say('By month', 'حسب الشهر'), columns: [c(say('Month', 'الشهر')), c(say('Currency', 'العملة')), c(say('Invoiced', 'المفوتر'), 1, 'amount'), c(say('Received', 'المحصّل'), 1, 'amount')], rows: r.rows.map((x) => [x.month, x.currency, pounds(x.invoiced), pounds(x.received)]) },
      { title: say('By payment method', 'حسب طريقة الدفع'), columns: [c(say('Method', 'الطريقة')), c(say('Currency', 'العملة')), c(say('Payments', 'عدد الدفعات'), 1, 'number'), c(say('Received', 'المحصّل'), 1, 'amount')], rows: r.methods.map((x) => [methodText[x.method][lang], x.c, x.n, pounds(x.sum)]) },
      { title: say('Debts today', 'الديون اليوم'), columns: [c(say('Company', 'الشركة'), 2.2), c(say('Invoice', 'الفاتورة'), 1.2), c(say('Due', 'الاستحقاق'), 0.9, 'date'), c(say('Currency', 'العملة'), 0.7), c(say('Left', 'المتبقي'), 1, 'amount'), c(say('Overdue', 'المتأخر'), 1, 'amount'), c(say('Days late', 'أيام التأخير'), 0.8, 'number')], rows: r.debts.map((d) => [(lang === 'ar' && d.nameAr) || d.name, d.number, d.dueOn, d.currency, pounds(d.left), pounds(d.late), d.days]) }] };
  },
  async performance(lang, s) {
    const say = words(lang); await requireFull(lang); const r = await performance(s);
    return one(say(`Staff performance, ${r.f.from} to ${r.f.to}`, `أداء الموظفين من ${r.f.from} إلى ${r.f.to}`), [c(say('Name', 'الاسم'), 1.7), ...r.columns.map((k) => c(k.label[lang], 1, 'number'))], r.rows.map((x) => [x.name, ...r.columns.map((k) => x.v[k.key])]));
  },
  async 'course-requests'(lang, s) {
    await requireStaff(lang, ['administration', 'finance']); const rows = await db().select({ r: courseRequests, name: providers.name }).from(courseRequests).innerJoin(providers, eq(providers.id, courseRequests.providerId)).where(requestFilter(s).where).orderBy(desc(courseRequests.createdAt)).limit(MOST);
    return { title: words(lang)('Course requests', 'طلبات الدورات'), sections: [requestSheet(lang, rows)] };
  },
  async 'my-course-requests'(lang) {
    const { organisation } = await requireClient(lang); const p = await providerOf(organisation.id);
    return { title: words(lang)('Course requests', 'طلبات الدورات'), sections: [requestSheet(lang, p ? (await db().select().from(courseRequests).where(eq(courseRequests.providerId, p.id)).orderBy(desc(courseRequests.createdAt)).limit(MOST)).map((r) => ({ r })) : [])] };
  },
  /** One conversation, with the notes only staff see. */
  async conversation(lang, s) {
    const say = words(lang); await requireStaff(lang, ['sales', 'finance', 'administration']); const [p] = /^[0-9a-f-]{36}$/.test(String(s.provider)) ? await db().select().from(providers).where(eq(providers.id, String(s.provider))) : []; if (!p) redirect(`/${lang}/staff/messages`);
    const rows = await db().select({ m: messages, author: users.name }).from(messages).innerJoin(users, eq(users.id, messages.authorId)).where(eq(messages.providerId, p.id)).orderBy(asc(messages.createdAt)).limit(MOST);
    return one(say(`Messages with ${p.name}`, `المحادثة مع ${p.name}`), [c(say('Time', 'الوقت'), 1.1), c(say('From', 'المرسل'), 1.1), c(say('Side', 'الجهة'), 0.8), c(say('Message', 'الرسالة'), 5)], rows.map(({ m, author }) => [stamp(m.createdAt, lang), author, m.kind === 'internal' ? say('Staff note', 'ملاحظة داخلية') : m.fromStaff ? 'ICPD' : p.name, m.kind === 'call' ? `${say('Call', 'مكالمة')} ${m.callAt ? stamp(m.callAt, lang) : ''} ${m.link ?? ''} ${m.body}` : m.body]));
  },
  async agreements(lang, s) {
    const say = words(lang); await requireStaff(lang, ['administration']); const rows = await db().select({ a: agreements, name: providers.name }).from(agreements).innerJoin(providers, eq(providers.id, agreements.providerId)).where(agreementFilter(s).where).orderBy(desc(agreements.sentAt)).limit(MOST);
    return one(say('Agreements', 'الاتفاقيات'), [c(say('Number', 'الرقم'), 1.2), c(say('Title', 'العنوان'), 2.4), c(say('Company', 'الشركة'), 1.8), c(say('Status', 'الحالة'), 1.1), c(say('Sent', 'الإرسال'), 0.9, 'date'), c(say('Answered', 'الرد'), 0.9, 'date'), c(say('Signed by', 'وقّعها'), 1.5), c(say('Reason', 'السبب'), 1.6)], rows.map(({ a, name }) => [a.number, a.title, name, agreementText[a.state][lang], on(a.sentAt), on(a.closedAt), a.signedName, a.reason]));
  },
  async resources(lang, s) {
    const say = words(lang); await requireFull(lang); const rows = await db().select().from(resources).where(resourceFilter(s).where).orderBy(asc(resources.section), asc(resources.createdAt)).limit(MOST);
    return one(say('Resources and templates', 'الموارد والقوالب'), [c(say('Title', 'العنوان'), 2.6), c(say('Description', 'الوصف'), 2.2), c(say('Code', 'الرمز'), 0.8), c(say('Section', 'القسم'), 1.4), c(say('Type', 'النوع'), 1.3), c(say('Required', 'إلزامي'), 0.7), c(say('Who sees it', 'من يراه'), 1.3), c(say('File', 'الملف'), 0.7)], rows.map((r) => [(lang === 'ar' && r.titleAr) || r.title, (lang === 'ar' && r.descriptionAr) || r.description, r.code, sectionText[r.section][lang], useText[r.use][lang], r.required ? say('Yes', 'نعم') : '', audienceText[r.audience][lang], r.fileId || r.fileArId ? say('Yes', 'نعم') : '']));
  },
  async 'resource-items'(lang, s) {
    const say = words(lang); await requireFull(lang); const rows = await db().select({ i: resourceItems, r: resources, name: providers.name }).from(resourceItems).innerJoin(resources, eq(resources.id, resourceItems.resourceId)).innerJoin(providers, eq(providers.id, resourceItems.providerId)).where(itemFilter(s).where).orderBy(asc(providers.name), asc(resources.title)).limit(MOST);
    return one(say('Documents sent to providers', 'المستندات المُرسلة إلى المزوّدين'), [c(say('Company', 'الشركة'), 1.8), c(say('Document', 'المستند'), 2.4), c(say('Status', 'الحالة'), 1.4), c(say('Sent', 'الإرسال'), 0.9, 'date'), c(say('Due', 'مطلوب قبل'), 0.9, 'date'), c(say('Returned', 'الإعادة'), 0.9, 'date')], rows.map(({ i, r, name }) => [name, (lang === 'ar' && r.titleAr) || r.title, itemText[i.state][lang], on(i.sentAt), i.dueOn, i.returnedAt ? on(i.returnedAt) : null]));
  },
  async surveys(lang, s) {
    const say = words(lang); await requireFull(lang); const provider = /^[0-9a-f-]{36}$/.test(String(s.provider)) ? String(s.provider) : '';
    const rows = await db().select({ s: surveys, c: certificates }).from(surveys).innerJoin(certificates, eq(certificates.id, surveys.certificateId)).where(provider ? eq(surveys.providerId, provider) : undefined).orderBy(desc(surveys.createdAt)).limit(MOST);
    return one(say('Learner ratings', 'تقييمات المتدربين'), [c(say('Date', 'التاريخ'), 0.9, 'date'), c(say('Provider', 'المزوّد'), 1.6), c(say('Course', 'الدورة'), 2), c(say('Learner', 'المتدرب'), 1.4), c(say('Company', 'الشركة'), 0.6, 'number'), c(say('Trainer', 'المدرب'), 0.6, 'number'), c('ICPD', 0.6, 'number'), c(say('Comment', 'التعليق'), 3)], rows.map(({ s: x, c: k }) => [on(x.createdAt), k.provider, k.title, k.learner, x.company, x.trainer, x.icpd, x.comment]));
  },
  /** Everything staff hold about one company, one sheet for each subject. Money only for those who may see it. */
  async company(lang, s) {
    const say = words(lang); const { roles } = await requireFull(lang); const [p] = /^[0-9a-f-]{36}$/.test(String(s.provider)) ? await db().select().from(providers).where(eq(providers.id, String(s.provider))) : [];
    if (!p) redirect(`/${lang}/staff/providers`);
    const [recs, certs, bills, people, log, signed, staff] = await Promise.all([
      db().select({ r: accreditationRecords, n: countOf }).from(accreditationRecords).where(eq(accreditationRecords.providerId, p.id)).orderBy(asc(accreditationRecords.title)), db().select().from(certificates).where(eq(certificates.providerId, p.id)).orderBy(desc(certificates.createdAt)).limit(MOST),
      roles.includes('finance') ? moneyOf(p.id) : null, p.organisationId ? db().select({ name: users.name, email: users.email, role: memberships.role }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(and(eq(memberships.organisationId, p.organisationId), isNull(memberships.revokedAt))) : [],
      db().select({ l: contactLog, author: users.name }).from(contactLog).innerJoin(users, eq(users.id, contactLog.authorId)).where(eq(contactLog.providerId, p.id)).orderBy(desc(contactLog.happenedOn)), db().select().from(agreements).where(eq(agreements.providerId, p.id)).orderBy(desc(agreements.sentAt)), staffList()]);
    const facts: [string, Cell][] = [[say('Name', 'الاسم'), p.name], [say('Name in Arabic', 'الاسم بالعربية'), p.nameAr], [say('Accreditation number', 'رقم الاعتماد'), p.number], [say('Stage', 'المرحلة'), stageText[p.stage][lang]], [say('Active', 'نشط'), p.active ? say('Yes', 'نعم') : say('No', 'لا')], [say('Payment', 'الدفع'), paymentText[p.payment][lang]], [say('Accredited from', 'معتمد من'), p.accreditedOn], [say('Accredited until', 'معتمد حتى'), p.accreditedUntil], [say('Country', 'البلد'), place(p.country, lang)], [say('Contact', 'جهة الاتصال'), p.contactName], [say('Email', 'البريد'), p.email], [say('Phone', 'الهاتف'), p.phone], [say('Website', 'الموقع'), p.website], [say('Address', 'العنوان'), p.address], [say('Registration', 'رقم التسجيل'), p.registrationNumber], [say('Package', 'الباقة'), p.packageName], [say('Certificate limit', 'حد الشهادات'), p.certLimit ?? say('None', 'لا يوجد')], [say('Responsible', 'المسؤول'), staff.find((x) => x.id === p.ownerId)?.name], [say('Notes', 'ملاحظات'), p.notes]];
    return { title: (lang === 'ar' && p.nameAr) || p.name, sections: [
      { title: say('Details', 'البيانات'), columns: [c(say('Item', 'البند'), 1), c(say('Value', 'القيمة'), 3)], rows: facts.filter(([, v]) => v) }, courseSheet(lang, recs, false), certificateSheet(lang, certs, false),
      ...(bills ? [{ title: say('Amounts', 'المبالغ'), columns: [c(say('Text', 'البيان'), 2.4), c(say('Type', 'النوع')), c(say('Currency', 'العملة'), 0.7), c(say('Amount', 'المبلغ'), 1, 'amount'), c(say('Due', 'الاستحقاق'), 1, 'date')] as Column[], rows: bills.charges.map((x) => [x.label, chargeText[x.kind][lang], x.currency, pounds(pence(x.amount)), x.dueOn]) }, billSheet(lang, bills.invoices, false), paidSheet(lang, bills.payments.filter((x) => !x.voidedAt), new Map(bills.invoices.map((i) => [i.id, i.number])), false)] : []),
      { title: say('People', 'الأشخاص'), columns: [c(say('Name', 'الاسم')), c(say('Email', 'البريد'), 1.5), c(say('Role', 'الدور'))], rows: people.map((x) => [x.name, x.email, x.role]) }, logSheet(lang, log),
      { title: say('Agreements', 'الاتفاقيات'), columns: [c(say('Number', 'الرقم')), c(say('Title', 'العنوان'), 2), c(say('Status', 'الحالة')), c(say('Sent', 'الإرسال'), 1, 'date'), c(say('Signed by', 'وقّعها'), 1.4)], rows: signed.map((a) => [a.number, a.title, agreementText[a.state][lang], on(a.sentAt), a.signedName]) }] };
  },
  async 'my-certificates'(lang, s) {
    const { organisation } = await requireClient(lang); const p = await providerOf(organisation.id);
    const rows = p ? await db().select().from(certificates).where(and(eq(certificates.providerId, p.id), certificateFilter({ q: s.q, course: s.course, batch: s.batch, from: s.from, to: s.to }).where)).orderBy(...sorted(s, 'certificates', desc(certificates.createdAt), asc(certificates.learner)).order).limit(MOST) : [];
    return { title: words(lang)('Certificates', 'الشهادات'), sections: [certificateSheet(lang, rows, false)] };
  },
  async 'my-courses'(lang) {
    const { organisation } = await requireClient(lang); const p = await providerOf(organisation.id);
    return { title: words(lang)('Accredited courses', 'الدورات المعتمدة'), sections: [courseSheet(lang, p ? await db().select({ r: accreditationRecords, n: countOf }).from(accreditationRecords).where(eq(accreditationRecords.providerId, p.id)).orderBy(asc(accreditationRecords.title)) : [], false)] };
  },
  /** For the accountant, and for the company itself. */
  async statement(lang, s) {
    const say = words(lang); const id = String(s.provider ?? ''); const [p] = /^[0-9a-f-]{36}$/.test(id) && (await moneyAccess(id)) ? await db().select().from(providers).where(eq(providers.id, id)) : []; if (!p) redirect(`/${lang}/account`);
    const d = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : ''); const from = d(s.from), to = d(s.to); const name = (lang === 'ar' && p.nameAr) || p.name; const list = statementOf(await moneyOf(id), lang, from, to);
    return { title: say(`Statement of account, ${name}`, `كشف حساب ${name}`), sections: [
      { title: say('Account', 'الحساب'), columns: [c(say('Item', 'البند'), 1), c(say('Value', 'القيمة'), 3)], rows: ([[say('Company', 'الشركة'), name], [say('Accreditation number', 'رقم الاعتماد'), p.number], [say('Period', 'الفترة'), `${from || say('the start', 'البداية')} ${say('to', 'إلى')} ${to || today()}`], ...list.map((x) => [`${x.closing < 0 ? say('In credit', 'رصيد زائد') : say('Left to pay', 'المتبقي')} (${x.currency})`, plainAmount(Math.abs(x.closing))])] as Cell[][]).filter((r) => r[1]) },
      ...list.map((x): Section => ({ title: x.currency, columns: [c(say('Date', 'التاريخ'), 0.9, 'date'), c(say('Entry', 'البيان'), 3), c(say('Debit (owed)', 'مدين (عليه)'), 1, 'amount'), c(say('Credit (paid)', 'دائن (له)'), 1, 'amount'), c(say('Balance', 'الرصيد'), 1, 'amount')],
        rows: [...(from ? [[from, say('Balance brought forward', 'رصيد سابق'), null, null, pounds(x.opening)] as Cell[]] : []), ...x.lines.map((l): Cell[] => [l.date, l.number ? `${l.text} ${l.number}` : l.text, l.debit ? pounds(l.debit) : null, l.credit ? pounds(l.credit) : null, pounds(l.balance)]), [null, say('Total', 'المجموع'), pounds(x.debit), pounds(x.credit), pounds(x.closing)]] })) ] };
  },
  async 'my-money'(lang) {
    const { organisation, membership } = await requireClient(lang); if (!['owner', 'finance'].includes(membership.role)) redirect(`/${lang}/account`);
    const p = await providerOf(organisation.id); const m = p && await moneyOf(p.id);
    return { title: words(lang)('Invoices and payments', 'الفواتير والدفعات'), sections: [billSheet(lang, m?.invoices ?? [], false), paidSheet(lang, m?.payments.filter((x) => !x.voidedAt) ?? [], new Map(m?.invoices.map((i) => [i.id, i.number])), false)] };
  },
  /** A learner's own list, opened by the note in their browser that follows the emailed link. */
  async learner(lang) {
    const email = readPass('visit', (await cookies()).get(LEARNER_COOKIE)?.value); if (!email) redirect(`/${lang}/my-certificates`);
    const rows = await db().select().from(certificates).where(and(eq(certificates.learnerEmail, email), inArray(certificates.status, ['issued']))).orderBy(desc(certificates.completedOn));
    return { title: words(lang)(`CPD record: ${rows.reduce((n, r) => n + Number(r.hours ?? 0), 0)} hours`, `سجل CPD: ${rows.reduce((n, r) => n + Number(r.hours ?? 0), 0)} ساعة`), sections: [certificateSheet(lang, rows)] };
  },
};

export async function noteExport(list: string, format: string, actorId: string | null, n: number) { await audit({ actorId, action: 'list.exported', detail: { list, format, rows: n } }); }
