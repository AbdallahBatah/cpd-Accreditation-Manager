'use server';

import { randomBytes } from 'node:crypto';
import { and, eq, inArray, isNull, max, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { db } from '@/db';
import { chargeKind, charges, instalments, type InvoiceLine, invoices, memberships, paymentMethod, payments, providers, siteSettings, users } from '@/db/schema';
import { requireFull, requireStaff } from '@/lib/access';
import { audit } from '@/lib/audit';
import { field, words, type FormState } from '@/lib/form';
import { asLang, type Lang } from '@/lib/i18n';
import { sendMail } from '@/lib/mail';
import { chargeText, currencies, INVOICE_SETTINGS, invoiceSettings, money, moneyOf, paidOf, pence, plainAmount, readAmount } from '@/lib/money';
import { today } from '@/lib/providers';
import { discountFor } from '@/lib/referrals';
import { site } from '@/lib/site';

const isId = (v: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
// Only what the typefaces of the PDF can draw.
const printable = (v: string) => /^[\p{Script=Latin}\p{Script=Arabic}\p{M}\x20-\x7e£€٠-٩،؛؟«»“”‘’–—\n]*$/u.test(v);
const MAX_LINES = 10;
const find = async (id: string) => (isId(id) ? (await db().select().from(providers).where(eq(providers.id, id)))[0] : undefined);
const fresh = (lang: Lang) => revalidatePath(`/${lang}`, 'layout');
const texts = (lang: Lang) => { const say = words(lang); return {
  gone: { message: say('This was not found. Refresh the page.', 'لم يُعثر على المطلوب. حدّث الصفحة.') }, amount: say('Enter an amount such as 450 or 450.50.', 'أدخل مبلغاً مثل 450 أو 450.50.'),
  date: say('Choose a date.', 'اختر التاريخ.'), signs: say('Use Arabic or English letters, numbers and ordinary punctuation.', 'استخدم أحرفاً عربية أو إنجليزية وأرقاماً وعلامات ترقيم عادية.'), reason: say('Write the reason.', 'اكتب السبب.'),
}; };

export async function addCharge(langIn: string, providerId: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const t = texts(lang); const me = await requireStaff(lang, ['finance']); const p = await find(providerId); const key = field(d, 'key');
  if (!p || !isId(key)) return t.gone;
  const kind = chargeKind.enumValues.find((k) => k === field(d, 'kind') && k !== 'vat'), amount = readAmount(field(d, 'amount', 20)), currency = field(d, 'currency', 3), dueOn = field(d, 'dueOn', 10); const label = field(d, 'label', 120) || (kind ? `${chargeText[kind].en} fee` : '');
  const errors: Record<string, string> = {};
  if (!kind) errors.kind = say('Choose what it is for.', 'اختر السبب.');
  if (!amount) errors.amount = t.amount;
  if (!(currency in currencies)) errors.currency = say('Choose a currency.', 'اختر العملة.');
  if (dueOn && !isDay(dueOn)) errors.dueOn = t.date;
  if (!printable(label)) errors.label = t.signs;
  if (Object.keys(errors).length) return { errors };
  await db().transaction(async (tx) => {
    const [row] = await tx.insert(charges).values({ id: key, providerId, kind: kind!, label, amount: plainAmount(amount!), currency, dueOn: dueOn || null, createdBy: me.user.id }).onConflictDoNothing().returning();
    if (row) await audit({ actorId: me.user.id, action: 'money.charge_added', subjectId: providerId, detail: { name: p.name, amount: money(amount!, currency), label } }, tx);
  });
  fresh(lang);
  return { ok: true, message: say('Added.', 'تمت الإضافة.') };
}

export async function removeCharge(langIn: string, id: string): Promise<FormState> {
  const lang = asLang(langIn); const me = await requireStaff(lang, ['finance']);
  if (!isId(id)) return texts(lang).gone;
  const done = await db().transaction(async (tx) => {
    const [c] = await tx.update(charges).set({ removedAt: new Date() }).where(and(eq(charges.id, id), isNull(charges.invoiceId), isNull(charges.removedAt))).returning();
    if (c) await audit({ actorId: me.user.id, action: 'money.charge_removed', subjectId: c.providerId, detail: { amount: money(pence(c.amount), c.currency), label: c.label } }, tx);
    return c;
  });
  fresh(lang);
  return done ? { ok: true } : texts(lang).gone;
}

export async function addPayment(langIn: string, providerId: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const t = texts(lang); const me = await requireStaff(lang, ['finance']); const p = await find(providerId); const key = field(d, 'key');
  if (!p || !isId(key)) return t.gone;
  const amount = readAmount(field(d, 'amount', 20)), method = paymentMethod.enumValues.find((m) => m === field(d, 'method')), paidOn = field(d, 'paidOn', 10), reference = field(d, 'reference', 120), invoiceId = field(d, 'invoiceId'); let currency = field(d, 'currency', 3);
  const errors: Record<string, string> = {};
  if (!amount) errors.amount = t.amount;
  if (!method) errors.method = say('Choose how it was paid.', 'اختر طريقة الدفع.');
  if (!isDay(paidOn)) errors.paidOn = t.date; else if (paidOn > today()) errors.paidOn = say('This date has not come yet.', 'هذا التاريخ لم يأتِ بعد.');
  if (!(currency in currencies)) errors.currency = say('Choose a currency.', 'اختر العملة.');
  if (invoiceId && !isId(invoiceId)) return t.gone;
  if (Object.keys(errors).length) return { errors };
  const result = await db().transaction(async (tx): Promise<FormState & { settled?: boolean }> => {
    // One at a time for each provider, so two payments cannot both fill the same invoice.
    const [now] = await tx.select().from(providers).where(eq(providers.id, providerId)).for('update');
    const [same] = await tx.select({ id: payments.id }).from(payments).where(eq(payments.id, key)); if (same) return { ok: true };
    if (invoiceId) {
      const [row] = await tx.select({ i: invoices, paid: paidOf }).from(invoices).where(and(eq(invoices.id, invoiceId), eq(invoices.providerId, providerId), eq(invoices.kind, 'final'), isNull(invoices.cancelledAt)));
      if (!row) return { errors: { invoiceId: say('Choose another invoice.', 'اختر فاتورة أخرى.') } };
      currency = row.i.currency; const left = pence(row.i.total) - pence(row.paid);
      if (amount! > left) return { errors: { amount: say(`Only ${money(left, currency)} is left on this invoice.`, `المتبقي على هذه الفاتورة ${money(left, currency, 'ar')} فقط.`) } };
    }
    await tx.insert(payments).values({ id: key, providerId, invoiceId: invoiceId || null, amount: plainAmount(amount!), currency, paidOn, method: method!, reference: reference || null, recordedBy: me.user.id });
    await audit({ actorId: me.user.id, action: 'money.payment_added', subjectId: providerId, detail: { name: p.name, amount: money(amount!, currency), paidOn } }, tx);
    const all = (await moneyOf(providerId, tx)).balances;
    const settled = now.payment === 'due' && all.some((b) => b.total > 0) && all.every((b) => b.owed <= 0);
    if (settled) { await tx.update(providers).set({ payment: 'paid' }).where(eq(providers.id, providerId)); await audit({ actorId: me.user.id, action: 'provider.status', subjectId: providerId, detail: { name: p.name, payment: 'paid' } }, tx); }
    return { ok: true, settled };
  });
  if (!result?.ok) return result;
  fresh(lang);
  return { ok: true, message: result.settled ? say('Recorded. Nothing is left to pay, so the company is now marked as paid.', 'سُجّلت الدفعة. لم يبقَ أي مبلغ، فأصبحت حالة الشركة «دفع».') : say('Payment recorded.', 'سُجّلت الدفعة.') };
}

export async function voidPayment(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const t = texts(lang); const me = await requireStaff(lang, ['finance']); const reason = field(d, 'reason', 200);
  if (!isId(id)) return t.gone;
  if (reason.length < 3) return { message: t.reason };
  const done = await db().transaction(async (tx) => {
    const [x] = await tx.update(payments).set({ voidedAt: new Date(), voidReason: reason }).where(and(eq(payments.id, id), isNull(payments.voidedAt))).returning();
    if (x) await audit({ actorId: me.user.id, action: 'money.payment_voided', subjectId: x.providerId, detail: { amount: money(pence(x.amount), x.currency), reason } }, tx);
    return x;
  });
  fresh(lang);
  return done ? { ok: true } : t.gone;
}

type Tx = Parameters<Parameters<ReturnType<typeof db>['transaction']>[0]>[0];
/** The next number of its kind this year. Numbers follow one another with no gaps, also when two people issue at once. */
async function nextNumber(kind: 'proforma' | 'final', tx: Tx) {
  const issuedOn = today(); const year = Number(issuedOn.slice(0, 4));
  await tx.execute(sql`select pg_advisory_xact_lock(${kind === 'final' ? 71001 : 71002})`);
  const [last] = await tx.select({ n: max(invoices.seq) }).from(invoices).where(and(eq(invoices.kind, kind), eq(invoices.year, year)));
  const seq = (last.n ?? 0) + 1;
  return { kind, issuedOn, year, seq, number: `${kind === 'final' ? 'INV' : 'PRO'}-${year}-${String(seq).padStart(4, '0')}`, token: randomBytes(18).toString('base64url') };
}
/** Puts the lines of a final invoice among the amounts to collect. Those already there are only tied to it. */
async function collect(i: typeof invoices.$inferSelect, by: string, tx: Tx) {
  const tied = i.lines.flatMap((l) => (l.charge ? [l.charge] : [])); let free: string[] = [];
  if (tied.length) free = (await tx.update(charges).set({ invoiceId: i.id, dueOn: sql`coalesce(${i.dueOn}::date, ${charges.dueOn})` }).where(and(inArray(charges.id, tied), eq(charges.providerId, i.providerId), isNull(charges.invoiceId), isNull(charges.removedAt))).returning({ id: charges.id })).map((c) => c.id);
  if (free.length !== tied.length) throw new Error('charge taken');
  const fresh = i.lines.filter((l) => !l.charge);
  if (fresh.length) await tx.insert(charges).values(fresh.map((l) => ({ id: crypto.randomUUID(), providerId: i.providerId, kind: l.kind, label: l.text, amount: l.amount, currency: i.currency, dueOn: i.dueOn, invoiceId: i.id, fromInvoice: true, createdBy: by })));
}
/** Emails the owner and the finance people of the account, only when the person issuing asked for it. */
const tell = (organisationId: string | null) => after(async () => {
  if (!organisationId) return;
  const people = await db().select({ email: users.email, name: users.name, language: users.language }).from(memberships).innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.organisationId, organisationId), isNull(memberships.revokedAt), inArray(memberships.role, ['owner', 'finance']), eq(users.emailVerified, true), isNull(users.disabledAt)));
  for (const x of people) await sendMail('invoice', x, '/account/billing');
});

export async function makeInvoice(langIn: string, providerId: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const t = texts(lang); const me = await requireStaff(lang, ['finance']); const p = await find(providerId); const key = field(d, 'key');
  if (!p || !isId(key)) return t.gone;
  const kind = field(d, 'kind') === 'final' ? 'final' as const : 'proforma' as const, currency = field(d, 'currency', 3), dueOn = field(d, 'dueOn', 10), note = field(d, 'note', 300).replace(/\s+/g, ' ');
  const errors: Record<string, string> = {}; const lines: InvoiceLine[] = [];
  if (!(currency in currencies)) errors.currency = say('Choose a currency.', 'اختر العملة.');
  if (dueOn && (!isDay(dueOn) || dueOn < today())) errors.dueOn = say('Choose today or a later date.', 'اختر تاريخ اليوم أو بعده.');
  if (!printable(note)) errors.note = t.signs;
  const ids = [...new Set(d.getAll('charge').filter((v): v is string => typeof v === 'string' && isId(v)))];
  const ticked = ids.length ? await db().select().from(charges).where(and(inArray(charges.id, ids), eq(charges.providerId, providerId), isNull(charges.invoiceId), isNull(charges.removedAt))) : [];
  if (ticked.length !== ids.length) return t.gone;
  if (ticked.some((c) => c.currency !== currency)) errors.currency = say('The ticked amounts are in another currency.', 'المبالغ المختارة بعملة أخرى.');
  for (const c of ticked) lines.push({ text: c.label, amount: c.amount, kind: c.kind, charge: c.id });
  for (let n = 1; n <= 5; n++) {
    const text = field(d, `text${n}`, 120).replace(/\s+/g, ' '), typed = field(d, `amount${n}`, 20);
    if (!text && !typed) continue;
    const amount = readAmount(typed, true);
    if (!text) errors[`text${n}`] = say('Write what it is for.', 'اكتب سبب المبلغ.'); else if (!printable(text)) errors[`text${n}`] = t.signs;
    if (!amount) errors[`amount${n}`] = t.amount;
    if (text && amount) lines.push({ text, amount: plainAmount(amount), kind: 'other' });
  }
  if (Object.keys(errors).length) return { errors };
  if (!lines.length) return { message: say('Tick an amount or write a line first.', 'اختر مبلغاً أو اكتب سطراً أولاً.') };
  if (lines.length > MAX_LINES) return { message: say(`An invoice holds up to ${MAX_LINES} lines.`, `تتسع الفاتورة لـ ${MAX_LINES} أسطر كحد أقصى.`) };
  const off = await discountFor(p, lines, { referral: d.get('referral') === 'on', welcome: d.get('welcome') === 'on' });
  lines.push(...off);
  if (lines.length > MAX_LINES) return { message: say(`An invoice holds up to ${MAX_LINES} lines, with the discount.`, `تتسع الفاتورة لـ ${MAX_LINES} أسطر مع الخصم.`) };
  const set = await invoiceSettings(); const net = lines.reduce((n, l) => n + pence(l.amount), 0); const vat = set.vat && Number(set.vatRate) > 0 && d.get('vat') === 'on' ? Math.round(net * Number(set.vatRate) / 100) : 0;
  if (net <= 0) return { message: say('The total must be more than zero.', 'يجب أن يكون المجموع أكبر من صفر.') };
  if (vat) lines.push({ text: `VAT ${Number(set.vatRate)}%`, amount: plainAmount(vat), kind: 'vat' });
  try {
    const made = await db().transaction(async (tx) => {
      const n = await nextNumber(kind, tx);
      const [row] = await tx.insert(invoices).values({ id: key, ...n, providerId, currency, lines, total: plainAmount(net + vat), note: note || null, dueOn: dueOn || null, createdBy: me.user.id,
        seller: { name: site.legalName, number: site.companyNumber, address: site.registeredOffice || undefined, email: site.email || undefined, phone: site.phone || undefined, vat: set.vat || undefined, bank: set.bank || undefined },
        buyer: { name: p.name, address: p.address ?? undefined, country: p.country, number: p.registrationNumber ?? undefined, contact: p.contactName ?? undefined, email: p.email ?? undefined, phone: p.phone ?? undefined } }).onConflictDoNothing({ target: invoices.id }).returning();
      if (!row) return null;
      const used = off.flatMap((l) => l.referrals ?? []);
      if (used.length) { const marked = await tx.update(providers).set({ referralRewardedAt: new Date() }).where(and(inArray(providers.id, used), eq(providers.referredBy, providerId), isNull(providers.referralRewardedAt))).returning({ id: providers.id }); if (marked.length !== used.length) throw new Error('charge taken'); }
      if (kind === 'final') await collect(row, me.user.id, tx);
      await audit({ actorId: me.user.id, action: 'money.invoice_issued', subjectId: providerId, detail: { number: row.number, name: p.name, total: money(net + vat, currency) } }, tx);
      return row;
    });
    if (made && d.get('tell') === 'on') tell(p.organisationId);
    fresh(lang);
    return { ok: true, message: made ? say(`${made.number} is ready. Open it from the list.`, `صدرت ${made.number}. افتحها من القائمة.`) : say('Already issued.', 'صدرت من قبل.') };
  } catch (e) { if (e instanceof Error && e.message === 'charge taken') return t.gone; throw e; }
}

export async function finalise(langIn: string, id: string): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const t = texts(lang); const me = await requireStaff(lang, ['finance']);
  if (!isId(id)) return t.gone;
  try {
    const made = await db().transaction(async (tx) => {
      const [i] = await tx.select().from(invoices).where(and(eq(invoices.id, id), eq(invoices.kind, 'proforma'), isNull(invoices.finalId), isNull(invoices.cancelledAt))).for('update');
      if (!i) return null;
      const n = await nextNumber('final', tx);
      const [row] = await tx.insert(invoices).values({ ...i, id: crypto.randomUUID(), ...n, dueOn: i.dueOn && i.dueOn >= n.issuedOn ? i.dueOn : null, finalId: null, createdBy: me.user.id, createdAt: new Date() }).returning();
      await collect(row, me.user.id, tx);
      await tx.update(invoices).set({ finalId: row.id }).where(eq(invoices.id, id));
      await audit({ actorId: me.user.id, action: 'money.invoice_issued', subjectId: i.providerId, detail: { number: row.number, from: i.number, name: i.buyer.name, total: money(pence(row.total), row.currency) } }, tx);
      return row;
    });
    fresh(lang);
    return made ? { ok: true, message: say(`${made.number} is ready.`, `صدرت ${made.number}.`) } : t.gone;
  } catch (e) { if (e instanceof Error && e.message === 'charge taken') return { message: say('An amount on this proforma was removed or is on another invoice. Cancel it and make a new one.', 'أحد مبالغ هذه الفاتورة حُذف أو أُضيف إلى فاتورة أخرى. ألغِها وأنشئ فاتورة جديدة.') }; throw e; }
}

/** The number stays used. Amounts written on the invoice go with it; amounts that were there before it wait to be invoiced again. */
export async function cancelInvoice(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const t = texts(lang); const me = await requireStaff(lang, ['finance']); const reason = field(d, 'reason', 200);
  if (!isId(id)) return t.gone;
  if (reason.length < 3) return { message: t.reason };
  const done = await db().transaction(async (tx) => {
    const [i] = await tx.update(invoices).set({ cancelledAt: new Date(), cancelReason: reason }).where(and(eq(invoices.id, id), isNull(invoices.cancelledAt), isNull(invoices.finalId))).returning();
    if (!i) return null;
    await tx.update(charges).set({ removedAt: new Date() }).where(and(eq(charges.invoiceId, id), eq(charges.fromInvoice, true)));
    await tx.update(charges).set({ invoiceId: null }).where(and(eq(charges.invoiceId, id), eq(charges.fromInvoice, false)));
    await tx.update(payments).set({ invoiceId: null }).where(eq(payments.invoiceId, id));
    await tx.update(invoices).set({ finalId: null }).where(eq(invoices.finalId, id));
    // A referral discount can be given again, unless a proforma that is still open carries it.
    for (const r of i.lines.flatMap((l) => l.referrals ?? [])) { const [kept] = await tx.select({ id: invoices.id }).from(invoices).where(and(eq(invoices.providerId, i.providerId), isNull(invoices.cancelledAt), sql`${invoices.lines} @> ${JSON.stringify([{ referrals: [r] }])}::jsonb`)).limit(1); if (!kept) await tx.update(providers).set({ referralRewardedAt: null }).where(eq(providers.id, r)); }
    await audit({ actorId: me.user.id, action: 'money.invoice_cancelled', subjectId: i.providerId, detail: { number: i.number, reason } }, tx);
    return i;
  });
  fresh(lang);
  return done ? { ok: true } : t.gone;
}

const MAX_PARTS = 12;
/** Splits a final invoice into dated payments, or changes them one by one. The amounts always add up to the invoice. */
export async function saveInstalments(langIn: string, id: string, how: 'split' | 'edit', _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const t = texts(lang); const me = await requireStaff(lang, ['finance']);
  const [i] = isId(id) ? await db().select().from(invoices).where(and(eq(invoices.id, id), eq(invoices.kind, 'final'), isNull(invoices.cancelledAt))) : [];
  if (!i) return t.gone;
  const total = pence(i.total); const errors: Record<string, string> = {}; let parts: { amount: number; dueOn: string }[] = [];
  if (how === 'split') {
    const n = Number(field(d, 'count', 2)), first = field(d, 'first', 10), every = Number(field(d, 'every', 2));
    if (!Number.isInteger(n) || n < 2 || n > MAX_PARTS) errors.count = say('Choose from 2 to 12.', 'اختر من 2 إلى 12.');
    if (!isDay(first)) errors.first = t.date;
    if (![1, 2, 3, 6].includes(every)) errors.every = say('Choose how often.', 'اختر الفترة.');
    if (Object.keys(errors).length) return { errors };
    const each = Math.floor(total / n); const [y, m, day] = first.split('-').map(Number);
    // The same day of each month, or its last day when the month is shorter. The first payment takes the odd pence.
    parts = Array.from({ length: n }, (_x, k) => { const at = m - 1 + k * every, last = new Date(Date.UTC(y, at + 1, 0)).getUTCDate(); return { amount: k ? each : total - each * (n - 1), dueOn: new Date(Date.UTC(y, at, Math.min(day, last))).toISOString().slice(0, 10) }; });
  } else {
    for (let k = 1; k <= MAX_PARTS; k++) {
      const typed = field(d, `amount${k}`, 20), dueOn = field(d, `due${k}`, 10);
      if (!typed && !dueOn) continue;
      const amount = readAmount(typed); if (!amount) errors[`amount${k}`] = t.amount; if (!isDay(dueOn)) errors[`due${k}`] = t.date;
      if (amount && isDay(dueOn)) parts.push({ amount, dueOn });
    }
    if (Object.keys(errors).length) return { errors };
    const sum = parts.reduce((n, x) => n + x.amount, 0);
    if (parts.length && sum !== total) return { message: say(`These add up to ${money(sum, i.currency)}, and the invoice is ${money(total, i.currency)}.`, `مجموع الأقساط ${money(sum, i.currency, 'ar')}، ومبلغ الفاتورة ${money(total, i.currency, 'ar')}.`) };
  }
  await db().transaction(async (tx) => {
    await tx.select({ id: invoices.id }).from(invoices).where(eq(invoices.id, id)).for('update');
    await tx.delete(instalments).where(eq(instalments.invoiceId, id));
    if (parts.length) await tx.insert(instalments).values(parts.map((x) => ({ invoiceId: id, amount: plainAmount(x.amount), dueOn: x.dueOn })));
    await audit({ actorId: me.user.id, action: 'money.instalments', subjectId: i.providerId, detail: { number: i.number, payments: parts.length } }, tx);
  });
  fresh(lang);
  return { ok: true, message: parts.length ? say('Saved. The company sees these dates.', 'تم الحفظ. ترى الشركة هذه المواعيد.') : say('The instalments were removed.', 'أُزيلت الأقساط.') };
}

/** Bank details appear on every invoice, so only someone with full access changes them. */
export async function saveInvoiceSettings(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang);
  const bank = field(d, 'bank', 600).replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean).join('\n'), vat = field(d, 'vat', 30).toUpperCase(), rate = field(d, 'vatRate', 5);
  const errors: Record<string, string> = {};
  if (!printable(bank)) errors.bank = texts(lang).signs; else if (bank.split('\n').length > 7) errors.bank = say('Up to 7 lines.', 'حتى 7 أسطر.');
  if (vat && !/^[A-Z0-9 ]{5,20}$/.test(vat)) errors.vat = say('Enter a number such as GB123456789.', 'أدخل رقماً مثل GB123456789.');
  if (rate && !(/^\d{1,2}(\.\d{1,2})?$/.test(rate))) errors.vatRate = say('Enter a number such as 20.', 'أدخل رقماً مثل 20.');
  if (Object.keys(errors).length) return { errors };
  const values = { invoiceBank: bank, invoiceVat: vat, invoiceVatRate: rate };
  await db().transaction(async (tx) => {
    for (const key of INVOICE_SETTINGS) await tx.insert(siteSettings).values({ key, value: values[key] }).onConflictDoUpdate({ target: siteSettings.key, set: { value: values[key], updatedAt: new Date() } });
    await audit({ actorId: me.user.id, action: 'settings.invoices_changed' }, tx);
  });
  fresh(lang);
  return { ok: true, message: say('Saved. New invoices will show it.', 'تم الحفظ. يظهر ذلك على الفواتير الجديدة.') };
}
