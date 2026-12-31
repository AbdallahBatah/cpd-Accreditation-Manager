'use server';

import { eq, inArray } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/db';
import { siteEntries, siteSettings, siteTexts } from '@/db/schema';
import { requireFull, requireStaff } from '@/lib/access';
import { accountModes } from '@/lib/accounts';
import { audit } from '@/lib/audit';
import { originals, pageTexts, settingKeys, syncContent } from '@/lib/content';
import { field, isEmail, words, type FormState } from '@/lib/form';
import { asLang } from '@/lib/i18n';
import { mailReady, sendMail } from '@/lib/mail';
import { tooMany } from '@/lib/throttle';

const editors = ['administration', 'system'] as const;
const tidy = (v: FormDataEntryValue | null, max: number) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, max) : '');
const done = async (lang: string) => { await syncContent(true); revalidatePath(`/${lang}/staff/content`, 'layout'); };

/** Saves only the texts that differ from what is stored, so two people can work on the same page. */
export async function saveTexts(langIn: string, pageId: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireStaff(lang, [...editors]);
  const page = pageTexts.find((p) => p.id === pageId);
  if (!page) return { message: say('This page was not found.', 'لم يُعثر على هذه الصفحة.') };
  const seen = Number(field(d, 'seen', 20)) || 0;
  const stored = new Map((await db().select().from(siteTexts).where(inArray(siteTexts.key, page.keys))).map((t) => [t.key, t]));
  const errors: Record<string, string> = {}; const save: { key: string; en: string; ar: string }[] = []; const restore: string[] = []; let clash = 0;
  for (const key of page.keys) {
    if (!d.has(`en:${key}`) || !d.has(`ar:${key}`)) continue;
    const first = originals.get(key)!; const was = stored.get(key) ?? first;
    const next = d.get(`reset:${key}`) === 'on' ? first : { en: tidy(d.get(`en:${key}`), 4000), ar: tidy(d.get(`ar:${key}`), 4000) };
    if (next.en === was.en && next.ar === was.ar) continue;
    if (!next.en) errors[`en:${key}`] = say('This text cannot be empty.', 'لا يمكن ترك هذا النص فارغاً.');
    if (!next.ar) errors[`ar:${key}`] = say('This text cannot be empty.', 'لا يمكن ترك هذا النص فارغاً.');
    if (stored.get(key) && stored.get(key)!.updatedAt.getTime() > seen) { clash++; continue; }
    if (next.en === first.en && next.ar === first.ar) restore.push(key); else save.push({ key, en: next.en, ar: next.ar });
  }
  if (Object.keys(errors).length) return { errors, message: say('Some texts are empty.', 'بعض النصوص فارغة.') };
  if (clash) return { message: say('Someone else has just changed some of these texts. Copy your wording, refresh the page and try again.', 'غيّر شخص آخر بعض هذه النصوص للتو. انسخ صياغتك، ثم حدّث الصفحة وحاول مرة أخرى.') };
  if (!save.length && !restore.length) return { ok: true, message: say('There was nothing to change.', 'لا يوجد تغيير لحفظه.') };
  await db().transaction(async (tx) => {
    for (const t of save) await tx.insert(siteTexts).values({ ...t, updatedBy: me.user.id, updatedAt: new Date() }).onConflictDoUpdate({ target: siteTexts.key, set: { en: t.en, ar: t.ar, updatedBy: me.user.id, updatedAt: new Date() } });
    if (restore.length) await tx.delete(siteTexts).where(inArray(siteTexts.key, restore));
    // The earlier wording is kept in the log, so a change can be undone by hand.
    await audit({ actorId: me.user.id, action: 'content.texts_changed', detail: { page: pageId, changed: save.length, restored: restore.length, before: [...save.map((t) => t.key), ...restore].slice(0, 40).map((k) => stored.get(k) ?? originals.get(k)!).map((t) => ({ en: t.en, ar: t.ar })) } }, tx);
  });
  await done(lang);
  return { ok: true, message: say('Saved. The website shows it within 15 seconds.', 'تم الحفظ. يظهر على الموقع خلال 15 ثانية.') };
}

export async function saveEntry(langIn: string, kind: 'page' | 'question', id: string | null, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireStaff(lang, [...editors]);
  if (kind !== 'page' && kind !== 'question') return null;
  const page = kind === 'page';
  const v = { titleEn: field(d, 'titleEn'), titleAr: field(d, 'titleAr'), leadEn: field(d, 'leadEn', 500), leadAr: field(d, 'leadAr', 500), bodyEn: tidy(d.get('bodyEn'), 30_000), bodyAr: tidy(d.get('bodyAr'), 30_000),
    slug: page ? field(d, 'slug', 60).toLowerCase() : null, published: d.get('published') === 'on', inFooter: page && d.get('inFooter') === 'on', position: Number.parseInt(field(d, 'position', 5), 10) || 0 };
  const errors: Record<string, string> = {}; const empty = say('This cannot be empty.', 'لا يمكن تركه فارغاً.');
  for (const k of ['titleEn', 'titleAr', 'bodyEn', 'bodyAr'] as const) if (!v[k]) errors[k] = empty;
  if (page && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v.slug!)) errors.slug = say('Use small English letters, numbers and dashes, such as our-team.', 'استخدم أحرفاً إنجليزية صغيرة وأرقاماً وشرطات، مثل our-team.');
  if (Object.keys(errors).length) return { errors, message: say('Some details need correcting.', 'بعض البيانات تحتاج إلى تصحيح.') };
  let row: { id: string } | undefined;
  try {
    row = await db().transaction(async (tx) => {
      const set = { ...v, updatedBy: me.user.id, updatedAt: new Date() };
      const [r] = id ? /^[0-9a-f-]{36}$/.test(id) ? await tx.update(siteEntries).set(set).where(eq(siteEntries.id, id)).returning() : [] : await tx.insert(siteEntries).values({ kind, ...set }).returning();
      if (r) await audit({ actorId: me.user.id, action: id ? 'content.entry_changed' : 'content.entry_added', subjectId: r.id, detail: { kind, title: v.titleEn, published: v.published } }, tx);
      return r;
    });
  } catch (e) {
    if (((e as { cause?: { code?: string } }).cause?.code) === '23505') return { errors: { slug: say('Another page already has this address.', 'هذا العنوان مستخدم لصفحة أخرى.') } };
    throw e;
  }
  if (!row) return { message: say('This was not found.', 'لم يُعثر على المطلوب.') };
  await done(lang);
  if (!id) redirect(`/${lang}/staff/content/entry/${row.id}?done=1`);
  return { ok: true, message: say('Saved. The website shows it within 15 seconds.', 'تم الحفظ. يظهر على الموقع خلال 15 ثانية.') };
}

export async function removeEntry(langIn: string, id: string, _: FormState): Promise<FormState> {
  const lang = asLang(langIn);
  const me = await requireStaff(lang, [...editors]);
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  await db().transaction(async (tx) => {
    const [r] = await tx.delete(siteEntries).where(eq(siteEntries.id, id)).returning();
    if (r) await audit({ actorId: me.user.id, action: 'content.entry_deleted', subjectId: id, detail: { kind: r.kind, slug: r.slug, titleEn: r.titleEn, titleAr: r.titleAr, bodyEn: r.bodyEn, bodyAr: r.bodyAr } }, tx);
  });
  await done(lang);
  redirect(`/${lang}/staff/content`);
}

export async function saveContact(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireStaff(lang, [...editors]);
  const v = { email: field(d, 'email'), phone: field(d, 'phone', 40), registeredOffice: field(d, 'registeredOffice', 300) };
  const errors: Record<string, string> = {};
  if (v.email && !isEmail(v.email)) errors.email = say('Enter an email address such as name@example.com.', 'أدخل بريداً إلكترونياً مثل name@example.com.');
  if (v.phone && !/^\+?[\d\s().-]{6,}$/.test(v.phone)) errors.phone = say('Enter a phone number with its country code.', 'أدخل رقم الهاتف مع رمز البلد.');
  if (Object.keys(errors).length) return { errors };
  await db().transaction(async (tx) => {
    for (const key of settingKeys) await tx.insert(siteSettings).values({ key, value: v[key] }).onConflictDoUpdate({ target: siteSettings.key, set: { value: v[key], updatedAt: new Date() } });
    await audit({ actorId: me.user.id, action: 'settings.contact_changed', detail: v }, tx);
  });
  await done(lang); revalidatePath(`/${lang}/staff/settings`);
  return { ok: true, message: say('Saved. The website shows it within 15 seconds.', 'تم الحفظ. يظهر على الموقع خلال 15 ثانية.') };
}

export async function saveAccountsMode(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireFull(lang);
  const mode = accountModes.find((m) => m === field(d, 'accounts'));
  if (!mode) return { message: say('Choose one of the options.', 'اختر أحد الخيارات.') };
  if (mode === 'open' && !mailReady()) return { message: say('Open registration needs the email settings first, because new clients must confirm their address.', 'يحتاج التسجيل المفتوح إلى إعدادات البريد أولاً، لأن العميل الجديد يجب أن يؤكد بريده.') };
  await db().transaction(async (tx) => {
    await tx.insert(siteSettings).values({ key: 'accounts', value: mode }).onConflictDoUpdate({ target: siteSettings.key, set: { value: mode, updatedAt: new Date() } });
    await audit({ actorId: me.user.id, action: 'settings.accounts_changed', detail: { mode } }, tx);
  });
  revalidatePath(`/${lang}/staff/settings`);
  return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}

/** Sends a test message to the person who asks, never to anyone else. */
export async function sendTest(langIn: string): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireStaff(lang, [...editors]);
  if (!mailReady() || await tooMany(`test-mail:${me.user.id}`, 5, 60)) return { message: say('Not sent. Check the email settings, or wait an hour.', 'لم تُرسل. راجع إعدادات البريد أو انتظر ساعة.') };
  return await sendMail('test', { email: me.user.email, name: me.user.name, language: lang }, '/staff')
    ? { ok: true, message: say(`Sent to ${me.user.email}. Look in the spam folder too.`, `أُرسلت إلى ${me.user.email}. راجع مجلد الرسائل غير المرغوبة أيضاً.`) }
    : { message: say('The email service refused the message. Check the key and that the domain is verified.', 'رفضت خدمة البريد الرسالة. راجع المفتاح وتأكد من توثيق النطاق.') };
}
