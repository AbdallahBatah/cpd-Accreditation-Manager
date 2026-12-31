'use server';

import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { audienceKeys, sectionKeys, suggested, useKeys } from '@/content/resource-list';
import { db } from '@/db';
import { providerFiles, providers, resourceItems, resources } from '@/db/schema';
import { requireClient, requireFull } from '@/lib/access';
import { isId } from '@/lib/applications';
import { audit } from '@/lib/audit';
import { field, words, type FormState } from '@/lib/form';
import { asLang, type Lang } from '@/lib/i18n';
import { peopleOf } from '@/lib/jobs';
import { sendMail } from '@/lib/mail';
import { providerOf, today } from '@/lib/providers';
import { resourcesFor } from '@/lib/resources';

const fresh = (lang: Lang) => revalidatePath(`/${lang}`, 'layout');
const pickOne = <V extends string>(v: string, all: readonly V[]) => all.find((x) => x === v);

/** Adds the names on the suggested list that are not there yet. They stay hidden from providers. */
export async function addSuggested(langIn: string): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang);
  const n = await db().transaction(async (tx) => {
    await tx.execute(sql`lock table library_entries in share row exclusive mode`);
    const have = await tx.select({ code: resources.code, title: resources.title }).from(resources); const add = suggested.filter(([code, , , , en]) => !have.some((h) => (code ? h.code === code : h.title === en)));
    if (add.length) { const now = Date.now(); await tx.insert(resources).values(add.map(([code, section, use, required, title, titleAr, about], i) => ({ code, section, use, required, title, titleAr, description: about?.en, descriptionAr: about?.ar, createdAt: new Date(now + i) }))); await audit({ actorId: me.user.id, action: 'library.added', subjectId: 'suggested', detail: { count: add.length } }, tx); }
    return add.length;
  });
  fresh(lang); return { ok: true, message: n ? say(`${n} added. Only staff can see them for now.`, `أُضيف ${n}. يراها الموظفون فقط حالياً.`) : say('They are all there already.', 'كلها موجودة من قبل.') };
}

export async function saveResource(langIn: string, id: string | null, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang); const section = pickOne(field(d, 'section', 20), sectionKeys), use = pickOne(field(d, 'use', 10), useKeys), audience = pickOne(field(d, 'audience', 12), audienceKeys); const title = field(d, 'title', 200); const errors: Record<string, string> = {};
  if (title.length < 2) errors.title = say('Enter a title.', 'أدخل العنوان.'); if (!section) errors.section = say('Choose a section.', 'اختر القسم.'); if (!use) errors.use = say('Choose a type.', 'اختر النوع.'); if (!audience) errors.audience = say('Choose who sees it.', 'اختر من يراه.');
  if (Object.keys(errors).length) return { errors };
  const values = { title, titleAr: field(d, 'titleAr', 200) || null, description: field(d, 'description', 500) || null, descriptionAr: field(d, 'descriptionAr', 500) || null, code: field(d, 'code', 20).replace(/^ICPD-/i, '').toUpperCase() || null, section, use, audience, required: d.get('required') === 'on', changedAt: new Date() };
  const [row] = id ? (isId(id) ? await db().update(resources).set(values).where(eq(resources.id, id)).returning() : []) : await db().insert(resources).values(values).returning(); if (!row) return { message: say('This was not found.', 'لم يُعثر على المطلوب.') };
  await audit({ actorId: me.user.id, action: id ? 'library.edited' : 'library.added', subjectId: row.id, detail: { title, audience } }); fresh(lang);
  if (!id) redirect(`/${lang}/staff/library/${row.id}#file`); return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}

/** Shows or hides a whole section at once. Entries that still need a file stay hidden from providers in any case. */
export async function showSection(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang); const section = field(d, 'section', 20), audience = pickOne(field(d, 'audience', 12), audienceKeys); const one = pickOne(section, sectionKeys);
  if (section !== 'every' && !one) return { errors: { section: say('Choose a section.', 'اختر القسم.') } }; if (!audience) return { errors: { audience: say('Choose who sees it.', 'اختر من يراه.') } };
  const rows = await db().update(resources).set({ audience, changedAt: new Date() }).where(one ? eq(resources.section, one) : undefined).returning({ id: resources.id });
  await audit({ actorId: me.user.id, action: 'library.edited', subjectId: section, detail: { audience, count: rows.length } }); fresh(lang); return { ok: true, message: say(`${rows.length} changed.`, `تم تغيير ${rows.length}.`) };
}

export async function removeResource(langIn: string, id: string): Promise<FormState> {
  const lang = asLang(langIn); const me = await requireFull(lang); if (!isId(id)) return null;
  await db().transaction(async (tx) => {
    const [r] = await tx.delete(resources).where(eq(resources.id, id)).returning(); if (!r) return; const files = [r.fileId, r.fileArId].filter((x): x is string => !!x);
    // What providers sent back stays in their own files.
    if (files.length) await tx.delete(providerFiles).where(and(inArray(providerFiles.id, files), isNull(providerFiles.providerId))); await audit({ actorId: me.user.id, action: 'library.removed', subjectId: id, detail: { title: r.title } }, tx);
  });
  fresh(lang); redirect(`/${lang}/staff/library`);
}

export async function sendResource(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang); const to = field(d, 'provider', 40), note = field(d, 'note', 1000), dueOn = field(d, 'dueOn', 10); const [r] = isId(id) ? await db().select().from(resources).where(eq(resources.id, id)) : []; if (!r) return { message: say('This was not found.', 'لم يُعثر على المطلوب.') };
  if (r.use !== 'upload' && !r.fileId && !r.fileArId) return { message: say('Upload its file first.', 'ارفع الملف أولاً.') };
  if (dueOn && !/^\d{4}-\d{2}-\d{2}$/.test(dueOn)) return { errors: { dueOn: say('Choose a date.', 'اختر التاريخ.') } };
  const list = to === 'accredited' ? await db().select().from(providers).where(and(eq(providers.stage, 'accredited'), eq(providers.active, true))) : isId(to) ? await db().select().from(providers).where(eq(providers.id, to)) : [];
  if (!list.length) return { errors: { provider: say('Choose a company.', 'اختر الشركة.') } };
  await db().transaction(async (tx) => {
    // Staff-only entries open to the companies they are sent to.
    if (r.audience === 'staff') await tx.update(resources).set({ audience: 'chosen' }).where(eq(resources.id, id));
    for (const p of list) await tx.insert(resourceItems).values({ resourceId: id, providerId: p.id, note: note || null, dueOn: dueOn || null, sentBy: me.user.id }).onConflictDoUpdate({ target: [resourceItems.resourceId, resourceItems.providerId], set: { state: 'sent', note: note || null, dueOn: dueOn || null, sentBy: me.user.id, sentAt: new Date() }, ...(to === 'accredited' && { setWhere: or(eq(resourceItems.state, 'sent'), eq(resourceItems.state, 'redo')) }) });
    await audit({ actorId: me.user.id, action: 'library.sent', subjectId: list.length === 1 ? list[0].id : id, detail: { title: r.title, count: list.length } }, tx);
  });
  if (d.get('tell') === 'on') after(async () => { for (const p of list) for (const x of await peopleOf(p.organisationId, ['owner', 'editor'])) await sendMail('resourceSent', x, '/account/resources', [x.language === 'ar' ? r.titleAr ?? r.title : r.title]); });
  fresh(lang); return { ok: true, message: list.length > 1 ? say(`Sent to ${list.length} companies.`, `أُرسل إلى ${list.length} شركة.`) : say(`Sent to ${list[0].name}.`, `أُرسل إلى ${list[0].name}.`) };
}

export async function checkItem(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireFull(lang); const ok = field(d, 'do', 10) === 'accept', note = field(d, 'note', 1000); if (!ok && note.length < 3) return { errors: { note: say('Write what needs correcting.', 'اكتب ما يحتاج إلى تصحيح.') } };
  const [i] = isId(id) ? await db().update(resourceItems).set({ state: ok ? 'accepted' : 'redo', note: note || null, checkedAt: new Date(), checkedBy: me.user.id }).where(and(eq(resourceItems.id, id), eq(resourceItems.state, 'returned'))).returning() : []; if (!i) return { message: say('This was already checked.', 'تمت مراجعته من قبل.') };
  const [r] = await db().select().from(resources).where(eq(resources.id, i.resourceId)); const [p] = await db().select().from(providers).where(eq(providers.id, i.providerId)); await audit({ actorId: me.user.id, action: 'library.checked', subjectId: p.id, detail: { title: r.title, state: i.state } });
  if (!ok) after(async () => { for (const x of await peopleOf(p.organisationId, ['owner', 'editor'])) await sendMail('resourceSent', x, '/account/resources', [x.language === 'ar' ? r.titleAr ?? r.title : r.title]); });
  fresh(lang); return { ok: true };
}

/** The provider confirms that it read a policy. */
export async function confirmRead(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireClient(lang); const p = await providerOf(me.organisation.id); if (!p || !['owner', 'editor'].includes(me.membership.role)) return { message: say('Your role does not allow this.', 'صلاحيتك لا تسمح بذلك.') };
  if (d.get('read') !== 'on') return { errors: { read: say('Tick the box first.', 'ضع العلامة أولاً.') } }; const x = (await resourcesFor(p)).find(({ r }) => r.id === id && r.use === 'read'); if (!x) return null; const now = new Date();
  const set = { state: 'accepted' as const, returnedAt: now, returnedBy: me.user.id }; await db().insert(resourceItems).values({ resourceId: id, providerId: p.id, ...set }).onConflictDoUpdate({ target: [resourceItems.resourceId, resourceItems.providerId], set });
  await audit({ actorId: me.user.id, action: 'library.read', subjectId: p.id, detail: { title: x.r.title, on: today(), file: x.r.fileId ?? x.r.fileArId } }); fresh(lang); return { ok: true };
}
