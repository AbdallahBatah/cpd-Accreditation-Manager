'use server';

import { and, count, eq, gte } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { accreditationRecords, providers, sessionsOnOffer } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { audit } from '@/lib/audit';
import { providerAccess } from '@/lib/certificate-access';
import { field, words, type FormState } from '@/lib/form';
import { asLang } from '@/lib/i18n';
import { providerOf, today } from '@/lib/providers';
import { readSale } from '@/lib/sale';

const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** The company's own words and its consent to be listed. */
export async function savePublicPage(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const me = await requireClient(lang); const p = await providerOf(me.organisation.id);
  if (!p || !['owner', 'editor'].includes(me.membership.role)) return { message: say('Your role does not allow this. Ask the account owner.', 'صلاحيتك لا تسمح بذلك. اطلبه من صاحب الحساب.') };
  const listed = d.get('listed') === 'on';
  await db().update(providers).set({ about: field(d, 'about', 1500) || null, aboutAr: field(d, 'aboutAr', 1500) || null, listed }).where(eq(providers.id, p.id));
  await audit({ actorId: me.user.id, action: 'provider.page', subjectId: p.id, detail: { name: p.name, listed } });
  revalidatePath(`/${lang}`, 'layout');
  return { ok: true, message: listed ? say('Saved. The page shows the change now.', 'تم الحفظ، والتغيير ظاهر في الصفحة الآن.') : say('Saved. Your page is hidden from the public.', 'تم الحفظ، وصفحتك مخفية عن الجمهور.') };
}

/** For the provider of this course, or the staff. */
async function course(id: string) {
  const [r] = isId(id) ? await db().select().from(accreditationRecords).where(eq(accreditationRecords.id, id)) : [];
  const who = r && await providerAccess(r.providerId);
  return r && who && (who.staff || ['owner', 'editor'].includes(who.role)) ? { r, actorId: who.me.user.id } : null;
}
export async function saveSale(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const c = await course(id); if (!c) return { message: say('This course was not found.', 'لم يُعثر على هذه الدورة.') };
  const { errors, values } = readSale(d, lang); if (Object.keys(errors).length) return { errors };
  await db().update(accreditationRecords).set(values).where(eq(accreditationRecords.id, id));
  await audit({ actorId: c.actorId, action: 'provider.page', subjectId: id, detail: { course: c.r.reference } });
  revalidatePath(`/${lang}`, 'layout'); return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}
export async function addDate(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const c = await course(id); if (!c) return { message: say('This course was not found.', 'لم يُعثر على هذه الدورة.') };
  const startsOn = field(d, 'startsOn', 10), endsOn = field(d, 'endsOn', 10) || startsOn, online = field(d, 'how', 10) === 'online', place = field(d, 'place', 120); const errors: Record<string, string> = {};
  if (!isDay(startsOn) || startsOn < today()) errors.startsOn = say('Choose a date from today on.', 'اختر تاريخاً من اليوم فصاعداً.'); else if (startsOn > c.r.expiresOn) errors.startsOn = say(`The accreditation of this course ends on ${c.r.expiresOn}.`, `ينتهي اعتماد هذه الدورة في ${c.r.expiresOn}.`);
  if (!isDay(endsOn) || endsOn < startsOn) errors.endsOn = say('The end cannot be before the start.', 'لا يمكن أن تكون النهاية قبل البداية.');
  if (!online && place.length < 2) errors.place = say('Enter the city or place.', 'أدخل المدينة أو المكان.');
  if (Object.keys(errors).length) return { errors };
  const [n] = await db().select({ n: count() }).from(sessionsOnOffer).where(and(eq(sessionsOnOffer.recordId, id), gte(sessionsOnOffer.endsOn, today())));
  if (n.n >= 60) return { message: say('A course can have up to 60 coming dates.', 'يمكن أن يكون للدورة 60 موعداً قادماً كحد أقصى.') };
  const [row] = await db().insert(sessionsOnOffer).values({ recordId: id, startsOn, endsOn, online, place: place || null, hours: field(d, 'hours', 60) || null, language: field(d, 'language', 60) || null, addedBy: c.actorId }).returning();
  await audit({ actorId: c.actorId, action: 'session.added', subjectId: row.id, detail: { course: c.r.reference, startsOn } });
  revalidatePath(`/${lang}`, 'layout'); return { ok: true, message: say('Added to the calendar.', 'أُضيف إلى التقويم.') };
}
export async function removeDate(langIn: string, id: string): Promise<FormState> {
  const lang = asLang(langIn); const [s] = isId(id) ? await db().select().from(sessionsOnOffer).where(eq(sessionsOnOffer.id, id)) : []; const c = s && await course(s.recordId); if (!c) return null;
  await db().delete(sessionsOnOffer).where(eq(sessionsOnOffer.id, id)); await audit({ actorId: c.actorId, action: 'session.removed', subjectId: id, detail: { course: c.r.reference, startsOn: s.startsOn } });
  revalidatePath(`/${lang}`, 'layout'); return { ok: true };
}
