'use server';

import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { isCountry } from '@/content/countries';
import { db } from '@/db';
import { contactKind, contactLog, enquiries, leadStage, providers, tasks } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { isId } from '@/lib/applications';
import { audit } from '@/lib/audit';
import { field, isEmail, words, type FormState } from '@/lib/form';
import { asLang } from '@/lib/i18n';
import { currencies, plainAmount, readAmount } from '@/lib/money';
import { staffList } from '@/lib/owners';
import { addDays, today } from '@/lib/providers';
import { salesKinds } from '@/lib/roles';
import { seesAll } from '@/lib/tasks';

const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const refresh = (lang: string) => revalidatePath(`/${lang}/staff`, 'layout');
const leadOf = async (id: string) => { const [e] = isId(id) ? await db().select().from(enquiries).where(eq(enquiries.id, id)) : []; return e && (salesKinds as readonly string[]).includes(e.kind) ? e : undefined; };
const gone = (lang: 'en' | 'ar') => ({ message: words(lang)('This was not found.', 'لم يُعثر على المطلوب.') });

async function readLead(d: FormData, lang: 'en' | 'ar', was?: typeof enquiries.$inferSelect) {
  const say = words(lang); const errors: Record<string, string> = {};
  const name = field(d, 'name', 120), email = field(d, 'email').toLowerCase(), phone = field(d, 'phone', 40), country = field(d, 'country', 2), typed = field(d, 'value', 20), value = typed ? readAmount(typed) : null, currency = field(d, 'currency', 3) || 'GBP', ownerId = field(d, 'owner', 60) || null;
  if (name.length < 2) errors.name = say('Enter a name.', 'أدخل الاسم.');
  if (email && !isEmail(email)) errors.email = say('Enter an email address such as name@example.com.', 'أدخل بريداً مثل name@example.com.');
  if (!email && !phone) errors.email = say('Enter an email address or a phone number.', 'أدخل بريداً أو رقم هاتف.');
  if (country && !isCountry(country)) errors.country = say('Choose a country.', 'اختر البلد.');
  if (typed && (!value || value < 0)) errors.value = say('Enter an amount such as 450.', 'أدخل مبلغاً مثل 450.');
  if (!(currency in currencies)) errors.currency = say('Choose a currency.', 'اختر العملة.');
  if (ownerId && !(await staffList()).some((s) => s.id === ownerId && (s.able || s.id === was?.ownerId))) errors.owner = say('Choose someone from the list.', 'اختر موظفاً من القائمة.');
  return { errors, values: { name, email, phone: phone || null, country: country || null, organisation: field(d, 'organisation', 160) || null, value: value ? plainAmount(value) : null, currency, ownerId } };
}

export async function addLead(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireStaff(lang, ['sales', 'administration']);
  const { errors, values } = await readLead(d, lang); if (Object.keys(errors).length) return { errors, message: say('Some details need correcting.', 'بعض البيانات تحتاج إلى تصحيح.') };
  const key = field(d, 'key', 40); const id = isId(key) ? key : randomUUID();
  const [row] = await db().insert(enquiries).values({ id, language: lang, kind: 'question', status: 'in_progress', ...values, ownerId: values.ownerId ?? me.user.id, message: field(d, 'message', 4000) || say('Added by staff.', 'أضافه الموظف.'), addedBy: me.user.id }).onConflictDoNothing().returning();
  if (row) await audit({ actorId: me.user.id, action: 'lead.added', subjectId: id, detail: { name: values.organisation ?? values.name } });
  refresh(lang); redirect(`/${lang}/staff/leads/${id}?done=1`);
}

export async function saveLead(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireStaff(lang, ['sales', 'administration']); const was = await leadOf(id); if (!was) return gone(lang);
  const { errors, values } = await readLead(d, lang, was); const providerId = field(d, 'providerId', 40);
  if (providerId && !(isId(providerId) && (await db().select({ id: providers.id }).from(providers).where(eq(providers.id, providerId))).length)) errors.providerId = say('Choose a company from the list.', 'اختر شركة من القائمة.');
  if (Object.keys(errors).length) return { errors };
  await db().update(enquiries).set({ ...values, providerId: providerId || null }).where(eq(enquiries.id, id));
  await audit({ actorId: me.user.id, action: 'lead.changed', subjectId: id, detail: { name: values.organisation ?? values.name } });
  refresh(lang); return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}

export async function moveLead(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireStaff(lang, ['sales', 'administration']); const was = await leadOf(id); if (!was) return gone(lang);
  const stage = leadStage.enumValues.find((s) => s === field(d, 'stage', 20)); const reason = field(d, 'lostReason', 300);
  if (!stage) return { errors: { stage: say('Choose a stage.', 'اختر المرحلة.') } };
  if (stage === 'lost' && reason.length < 2) return { errors: { lostReason: say('Write why it was lost. It helps the next report.', 'اكتب سبب الخسارة، فهو يفيد في التقارير.') } };
  // Whoever moves an unassigned lead looks after it from then on.
  await db().update(enquiries).set({ stage, ...(stage !== was.stage && { stageAt: new Date() }), lostReason: stage === 'lost' ? reason : null, status: stage === 'won' || stage === 'lost' ? 'closed' : stage === 'new' ? was.status : 'in_progress', ownerId: was.ownerId ?? me.user.id }).where(eq(enquiries.id, id));
  if (stage !== was.stage) await audit({ actorId: me.user.id, action: 'lead.stage', subjectId: id, detail: { name: was.organisation ?? was.name, from: was.stage, to: stage } });
  refresh(lang); return { ok: true, message: say('Moved.', 'تم النقل.') };
}

export type About = { provider?: string; enquiry?: string };
/** Notes and tasks belong to one company or one lead, and only for people who may open it. */
async function about(lang: 'en' | 'ar', a: About) {
  if (a.enquiry) { const me = await requireStaff(lang, ['sales', 'administration']); return (await leadOf(a.enquiry)) ? { me, link: { enquiryId: a.enquiry } } : null; }
  const me = await requireStaff(lang, ['sales', 'finance', 'administration']);
  if (!a.provider) return { me, link: {} };
  return isId(a.provider) && (await db().select({ id: providers.id }).from(providers).where(eq(providers.id, a.provider))).length ? { me, link: { providerId: a.provider } } : null;
}
export async function addContact(langIn: string, a: About, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const w = await about(lang, a); if (!w || (!a.enquiry && !a.provider)) return gone(lang);
  const kind = contactKind.enumValues.find((k) => k === field(d, 'kind', 20)) ?? 'note'; const body = field(d, 'body', 3000), when = field(d, 'happenedOn', 10) || today(), minutes = field(d, 'minutes', 4); const errors: Record<string, string> = {};
  if (body.length < 2) errors.body = say('Write a few words.', 'اكتب بضع كلمات.');
  if (!isDay(when) || when > addDays(today(), 1)) errors.happenedOn = say('Choose a date that is not in the future.', 'اختر تاريخاً ليس في المستقبل.');
  if (minutes && !/^\d{1,3}$/.test(minutes)) errors.minutes = say('Enter whole minutes.', 'أدخل الدقائق رقماً صحيحاً.');
  if (Object.keys(errors).length) return { errors };
  const key = field(d, 'key', 40); const id = isId(key) ? key : randomUUID();
  const [row] = await db().insert(contactLog).values({ id, kind, ...w.link, body, minutes: minutes && kind !== 'note' ? Number(minutes) : null, happenedOn: when, authorId: w.me.user.id }).onConflictDoNothing().returning({ id: contactLog.id });
  if (row) await audit({ actorId: w.me.user.id, action: 'contact.added', subjectId: a.enquiry ?? a.provider, detail: { kind } });
  refresh(lang); return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}
export async function removeContact(langIn: string, id: string): Promise<FormState> {
  const lang = asLang(langIn); const me = await requireStaff(lang, ['sales', 'finance', 'administration']); const [row] = isId(id) ? await db().select().from(contactLog).where(eq(contactLog.id, id)) : [];
  if (!row || (row.authorId !== me.user.id && !me.full)) return gone(lang);
  await db().delete(contactLog).where(eq(contactLog.id, id)); await audit({ actorId: me.user.id, action: 'contact.removed', subjectId: row.enquiryId ?? row.providerId, detail: { kind: row.kind } });
  refresh(lang); return { ok: true };
}

export async function addTask(langIn: string, a: About, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const w = await about(lang, a); if (!w) return gone(lang);
  const title = field(d, 'title', 300), dueOn = field(d, 'dueOn', 10), assigneeId = field(d, 'assignee', 60) || w.me.user.id; const errors: Record<string, string> = {};
  if (title.length < 2) errors.title = say('Write what has to be done.', 'اكتب المطلوب.');
  if (!isDay(dueOn)) errors.dueOn = say('Choose a date.', 'اختر التاريخ.');
  const who = (await staffList()).find((s) => s.id === assigneeId && s.able); if (!who) errors.assignee = say('Choose someone from the list.', 'اختر موظفاً من القائمة.');
  if (Object.keys(errors).length) return { errors };
  const key = field(d, 'key', 40); const id = isId(key) ? key : randomUUID();
  const [row] = await db().insert(tasks).values({ id, title, dueOn, assigneeId, ...w.link, createdBy: w.me.user.id }).onConflictDoNothing().returning({ id: tasks.id });
  if (row) await audit({ actorId: w.me.user.id, action: 'task.added', subjectId: id, detail: { for: who!.name, dueOn } });
  refresh(lang); return { ok: true, message: say('Task added.', 'أُضيفت المهمة.') };
}
export async function changeTask(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireStaff(lang, ['sales', 'finance', 'administration']); const [t] = isId(id) ? await db().select().from(tasks).where(eq(tasks.id, id)) : [];
  if (!t || !(seesAll(me) || t.assigneeId === me.user.id || t.createdBy === me.user.id)) return gone(lang);
  const what = field(d, 'do', 10);
  if (what === 'done') { const [r] = await db().update(tasks).set({ doneAt: new Date(), doneBy: me.user.id }).where(and(eq(tasks.id, id), isNull(tasks.doneAt))).returning({ id: tasks.id }); if (r) await audit({ actorId: me.user.id, action: 'task.done', subjectId: id }); }
  else if (what === 'undo') { await db().update(tasks).set({ doneAt: null, doneBy: null }).where(eq(tasks.id, id)); await audit({ actorId: me.user.id, action: 'task.changed', subjectId: id, detail: { reopened: true } }); }
  else if (what === 'save') {
    const dueOn = field(d, 'dueOn', 10), assigneeId = field(d, 'assignee', 60); const who = (await staffList()).find((s) => s.id === assigneeId && (s.able || s.id === t.assigneeId));
    if (!isDay(dueOn)) return { errors: { dueOn: say('Choose a date.', 'اختر التاريخ.') } }; if (!who) return { errors: { assignee: say('Choose someone from the list.', 'اختر موظفاً من القائمة.') } };
    await db().update(tasks).set({ dueOn, assigneeId }).where(eq(tasks.id, id)); await audit({ actorId: me.user.id, action: 'task.changed', subjectId: id, detail: { for: who.name, dueOn } });
  }
  refresh(lang); return { ok: true };
}
