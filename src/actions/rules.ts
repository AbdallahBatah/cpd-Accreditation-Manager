'use server';

import { and, eq, isNull, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { chargeBasis, charges, packages, providers, siteSettings } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { audit } from '@/lib/audit';
import { billingFor, toCharge, unitText } from '@/lib/charging';
import { field, words, type FormState } from '@/lib/form';
import { asLang, type Lang } from '@/lib/i18n';
import { runDaily } from '@/lib/jobs';
import { mailReady } from '@/lib/mail';
import { currencies, money, pence, plainAmount, readAmount } from '@/lib/money';
import { readDays, ruleDefaults, type RuleKey } from '@/lib/rules';

const isId = (v: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const digits = (v: string) => v.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace('٫', '.');
const fresh = (lang: Lang) => revalidatePath(`/${lang}`, 'layout');
const whole = (v: string) => { const t = digits(v).replace(/[,\s]/g, ''); return /^\d{1,6}$/.test(t) ? Number(t) : null; };

export async function saveRules(langIn: string, which: 'days' | 'referral', _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang); const errors: Record<string, string> = {}; const values: Partial<Record<RuleKey, string>> = {};
  if (which === 'days') for (const k of ['renewDays', 'soonDays', 'lateDays'] as const) {
    const v = digits(field(d, k, 100)); const n = readDays(v);
    if (v && !/^[\d\s,،;؛-]+$/.test(v)) errors[k] = say('Write numbers of days with commas between them, such as 90, 30, 7.', 'اكتب عدد الأيام وبينها فواصل، مثل 90، 30، 7.');
    else if (n.length > 8) errors[k] = say('Up to 8 reminders.', 'حتى 8 تذكيرات.');
    values[k] = (k === 'lateDays' ? n : [...n].reverse()).join(', ');
  } else for (const k of ['referralPercent', 'referralMax', 'welcomePercent'] as const) {
    const v = digits(field(d, k, 6)) || '0';
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(v) || Number(v) > 100) errors[k] = say('Enter a number from 0 to 100.', 'أدخل رقماً من 0 إلى 100.');
    values[k] = String(Number(v));
  }
  if (Object.keys(errors).length) return { errors };
  await db().transaction(async (tx) => {
    for (const [key, value] of Object.entries(values)) if (key in ruleDefaults) await tx.insert(siteSettings).values({ key, value }).onConflictDoUpdate({ target: siteSettings.key, set: { value, updatedAt: new Date() } });
    await audit({ actorId: me.user.id, action: 'settings.rules_changed', detail: values }, tx);
  });
  fresh(lang);
  return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}

export async function remindNow(langIn: string): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); await requireFull(lang);
  if (!mailReady()) return { message: say('Email is not switched on.', 'البريد غير مفعّل.') };
  const r = await runDaily(true);
  return r ? { ok: true, message: say(`Sent now. Renewals: ${r.renewals}. Invoices: ${r.bills}. Staff tasks: ${r.tasks}. Certificates: ${r.certificates}.`, `أُرسل الآن. تجديد: ${r.renewals}. فواتير: ${r.bills}. مهام موظفين: ${r.tasks}. شهادات: ${r.certificates}.`) } : { message: say('Try again in a moment.', 'حاول بعد قليل.') };
}

export async function savePackage(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang); const errors: Record<string, string> = {};
  const name = field(d, 'name', 80), many = field(d, 'certificates', 10), each = field(d, 'perLearner', 10), courseMost = field(d, 'courses', 10), people = field(d, 'people', 10), price = field(d, 'price', 20), currency = field(d, 'currency', 3);
  for (const [k, v] of [['courses', courseMost], ['people', people]]) if (v && !whole(v)) errors[k] = say('Enter a whole number.', 'أدخل عدداً صحيحاً.');
  if (name.length < 2) errors.name = say('Enter a name.', 'أدخل الاسم.');
  if (many && !whole(many)) errors.certificates = say('Enter a whole number.', 'أدخل عدداً صحيحاً.');
  if (each && !whole(each)) errors.perLearner = say('Enter a whole number.', 'أدخل عدداً صحيحاً.');
  const p = price ? readAmount(price) : null; if (price && !p) errors.price = say('Enter an amount such as 450 or 450.50.', 'أدخل مبلغاً مثل 450 أو 450.50.');
  if (!(currency in currencies)) errors.currency = say('Choose a currency.', 'اختر العملة.');
  if (Object.keys(errors).length) return { errors };
  await db().transaction(async (tx) => {
    await tx.insert(packages).values({ name, certificates: many ? whole(many) : null, perLearner: each ? whole(each) : null, courses: courseMost ? whole(courseMost) : null, people: people ? whole(people) : null, price: p ? plainAmount(p) : null, currency });
    await audit({ actorId: me.user.id, action: 'package.added', detail: { name } }, tx);
  });
  fresh(lang);
  return { ok: true, message: say('Added.', 'تمت الإضافة.') };
}
export async function removePackage(langIn: string, id: string): Promise<FormState> {
  const lang = asLang(langIn); const me = await requireFull(lang);
  if (!isId(id)) return null;
  await db().transaction(async (tx) => {
    const [x] = await tx.update(packages).set({ removedAt: new Date() }).where(and(eq(packages.id, id), isNull(packages.removedAt))).returning();
    if (x) await audit({ actorId: me.user.id, action: 'package.removed', detail: { name: x.name } }, tx);
  });
  fresh(lang);
  return { ok: true };
}

/** How many certificates a company may issue: from a package, typed in, or by selling more. */
export async function saveLimits(langIn: string, providerId: string, how: 'package' | 'extra', _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang); const errors: Record<string, string> = {};
  const [p] = isId(providerId) ? await db().select().from(providers).where(eq(providers.id, providerId)) : [];
  if (!p) return { message: say('This provider was not found.', 'لم يُعثر على هذا المزوّد.') };
  let set: Record<string, unknown> = {}; let charge: { label: string; amount: number; currency: string; kind: 'accreditation' | 'certificates' } | null = null;
  const key = field(d, 'key', 36);
  if (how === 'package') {
    const id = field(d, 'package', 36); const [k] = isId(id) ? await db().select().from(packages).where(and(eq(packages.id, id), isNull(packages.removedAt))) : [];
    if (!k) return { errors: { package: say('Choose a package.', 'اختر باقة.') } };
    set = { chargeBy: 'package', billing: 'free', certLimit: k.certificates, learnerLimit: k.perLearner, courseLimit: k.courses, peopleLimit: k.people, packageName: k.name };
    if (d.get('charge') === 'on' && k.price) charge = { label: k.name, amount: pence(k.price), currency: k.currency, kind: 'accreditation' };
  } else {
    const n = whole(field(d, 'extra', 10)), price = field(d, 'price', 20), amount = price ? readAmount(price) : null, currency = field(d, 'currency', 3);
    if (!n) errors.extra = say('Enter a whole number.', 'أدخل عدداً صحيحاً.');
    if (price && !amount) errors.price = say('Enter an amount such as 450 or 450.50.', 'أدخل مبلغاً مثل 450 أو 450.50.');
    if (!(currency in currencies)) errors.currency = say('Choose a currency.', 'اختر العملة.');
    if (p.certLimit === null) return { message: say('This company has no limit now, so there is nothing to add to.', 'لا يوجد حد لهذه الشركة الآن، فلا حاجة إلى زيادة.') };
    set = { certLimit: sql`${providers.certLimit} + ${n ?? 0}` };
    if (amount) charge = { label: `${n} additional certificates`, amount, currency, kind: 'certificates' };
  }
  if (Object.keys(errors).length) return { errors };
  if (!isId(key)) return { message: say('Refresh the page and try again.', 'حدّث الصفحة وحاول مرة أخرى.') };
  const done = await db().transaction(async (tx) => {
    // A second press of the same button finds its amount already there and changes nothing.
    if (charge) { const [row] = await tx.insert(charges).values({ id: key, providerId, kind: charge.kind, label: charge.label, amount: plainAmount(charge.amount), currency: charge.currency, createdBy: me.user.id }).onConflictDoNothing().returning(); if (!row) return false; await audit({ actorId: me.user.id, action: 'money.charge_added', subjectId: providerId, detail: { name: p.name, amount: money(charge.amount, charge.currency), label: charge.label } }, tx); }
    const [now] = await tx.update(providers).set(set).where(eq(providers.id, providerId)).returning();
    await audit({ actorId: me.user.id, action: 'provider.limits', subjectId: providerId, detail: { name: p.name, certificates: now.certLimit ?? 'no limit', perLearner: now.learnerLimit ?? 'no limit' } }, tx);
    return true;
  });
  fresh(lang);
  return { ok: true, message: !done ? say('Already saved.', 'حُفظ من قبل.') : charge ? say('Saved, and the amount waits for an invoice.', 'تم الحفظ، والمبلغ بانتظار إصدار فاتورة.') : say('Saved.', 'تم الحفظ.') };
}

/** How a company pays: what is counted, its price, how much is included and when it ends. */
export async function savePlan(langIn: string, providerId: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang); const errors: Record<string, string> = {}; const [p] = isId(providerId) ? await db().select().from(providers).where(eq(providers.id, providerId)) : [];
  if (!p) return { message: say('This provider was not found.', 'لم يُعثر على هذا المزوّد.') };
  const by = chargeBasis.enumValues.find((b) => b === field(d, 'chargeBy', 20)); if (!by) return { errors: { chargeBy: say('Choose one.', 'اختر الطريقة.') } };
  const typed = field(d, 'unitPrice', 20), price = typed ? readAmount(typed) : null, currency = field(d, 'unitCurrency', 3), until = field(d, 'accreditedUntil', 10); const most: Record<string, number | null> = {};
  for (const k of ['certLimit', 'courseLimit', 'peopleLimit', 'learnerLimit'] as const) { const v = field(d, k, 10); most[k] = v ? whole(v) : null; if (v && !most[k]) errors[k] = say('Enter a whole number, or leave it empty.', 'أدخل عدداً صحيحاً أو اترك الخانة فارغة.'); }
  if (typed && !price) errors.unitPrice = say('Enter an amount such as 5 or 5.50.', 'أدخل مبلغاً مثل 5 أو 5.50.');
  if (by !== 'package' && !typed) errors.unitPrice = say('Enter the price for one.', 'أدخل سعر الوحدة.');
  if (!(currency in currencies)) errors.unitCurrency = say('Choose a currency.', 'اختر العملة.');
  if (until && (!/^\d{4}-\d{2}-\d{2}$/.test(until) || Number.isNaN(Date.parse(until)) || (p.accreditedOn && until <= p.accreditedOn))) errors.accreditedUntil = say('Choose a date after the accreditation started.', 'اختر تاريخاً بعد بداية الاعتماد.');
  if (Object.keys(errors).length) return { errors };
  const values = { ...most, chargeBy: by, billing: billingFor(by), unitPrice: by === 'package' || !price ? null : plainAmount(price), unitCurrency: by === 'package' ? null : currency, ...(until && { accreditedUntil: until }), ...(by !== 'package' && { packageName: null }) };
  await db().transaction(async (tx) => { await tx.update(providers).set(values).where(eq(providers.id, providerId)); await audit({ actorId: me.user.id, action: 'provider.plan', subjectId: providerId, detail: { name: p.name, by, ...(values.unitPrice && { price: `${values.unitPrice} ${currency}` }), ...most, ...(until && { until }) } }, tx); });
  fresh(lang); return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}

/** Puts what was used and not charged yet on the list of amounts, ready for an invoice. */
export async function chargeUse(langIn: string, providerId: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang); const key = field(d, 'key', 36); if (!isId(providerId) || !isId(key)) return { message: say('Refresh the page and try again.', 'حدّث الصفحة وحاول مرة أخرى.') };
  const done = await db().transaction(async (tx) => {
    const [p] = await tx.select().from(providers).where(eq(providers.id, providerId)).for('update'); const x = p && await toCharge(p, tx); if (!x?.units) return null;
    const label = `${x.units} ${unitText[x.basis].en}, from ${x.start}`; await tx.insert(charges).values({ id: key, providerId, kind: 'certificates', label, amount: plainAmount(x.amount), currency: x.currency, basis: x.basis, units: x.units, period: x.start, createdBy: me.user.id });
    await audit({ actorId: me.user.id, action: 'money.charge_added', subjectId: providerId, detail: { name: p.name, amount: money(x.amount, x.currency), label } }, tx); return x;
  });
  fresh(lang); return done ? { ok: true, message: say('Added. Choose it when you make the next invoice.', 'أُضيف المبلغ. اختره عند إصدار الفاتورة التالية.') } : { message: say('Nothing new to charge.', 'لا يوجد استخدام جديد لحسابه.') };
}
