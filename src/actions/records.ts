'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { serviceBySlug } from '@/content/services';
import { isCountry } from '@/content/countries';
import { db } from '@/db';
import { accreditationRecords, agreements, certificateBatches, charges, conversations, courseRequests, designs, invoices, messages, organisations, payments, providerFiles, providers, providerSignatures, sessionsOnOffer } from '@/db/schema';
import { usedCourses } from '@/lib/charging';
import { requireFull } from '@/lib/access';
import { audit } from '@/lib/audit';
import { field, isEmail, webAddress, words, type FormState } from '@/lib/form';
import { asLang } from '@/lib/i18n';
import { accreditedValues, tellAccredited } from '@/lib/providers';
import { cleanReference } from '@/lib/records';
import { readSale } from '@/lib/sale';

const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const taken = (e: unknown) => ((e as { cause?: { code?: string } }).cause?.code ?? (e as { code?: string }).code) === '23505';
const latin = (v: string) => v.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace('٫', '.');

export async function saveProvider(langIn: string, id: string | null, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireFull(lang);
  const name = field(d, 'name'); const country = field(d, 'country', 2); const website = field(d, 'website', 300); const email = field(d, 'email').toLowerCase();
  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = say('Enter the name.', 'أدخل الاسم.');
  if (!isCountry(country)) errors.country = say('Choose a country.', 'اختر البلد.');
  if (website && !webAddress(website)) errors.website = say('Enter a web address such as example.com.', 'أدخل عنوان موقع مثل example.com.');
  if (email && !isEmail(email)) errors.email = say('Enter an email address such as name@example.com.', 'أدخل بريداً إلكترونياً مثل name@example.com.');
  if (Object.keys(errors).length) return { errors };
  const values = { name, nameAr: field(d, 'nameAr') || null, country, website: website ? webAddress(website) : null, listed: d.get('listed') === 'on',
    kind: field(d, 'kind') === 'individual' ? 'individual' as const : 'organisation' as const, contactName: field(d, 'contactName', 120) || null, email: email || null, phone: field(d, 'phone', 40) || null, notes: field(d, 'notes', 2000) || null, address: field(d, 'address', 250) || null, registrationNumber: field(d, 'registrationNumber', 60) || null };
  const saved = await db().transaction(async (tx) => {
    const [old] = id && isId(id) ? await tx.select({ name: providers.name }).from(providers).where(eq(providers.id, id)) : [];
    const [row] = id ? isId(id) ? await tx.update(providers).set(values).where(eq(providers.id, id)).returning() : [] : await tx.insert(providers).values({ ...values, ownerId: me.user.id }).returning();
    // The client's own account carries the same name, unless they gave it a different one.
    if (row?.organisationId && old && old.name !== name) await tx.update(organisations).set({ legalName: name, updatedAt: new Date() }).where(and(eq(organisations.id, row.organisationId), eq(organisations.legalName, old.name)));
    if (row) await audit({ actorId: me.user.id, action: id ? 'provider.changed' : 'provider.added', subjectId: row.id, detail: { name, listed: values.listed } }, tx);
    return row;
  });
  if (!saved) return { message: say('This provider was not found.', 'لم يُعثر على هذا المزوّد.') };
  revalidatePath(`/${lang}/staff`, 'layout');
  if (!id) redirect(`/${lang}/staff/providers/${saved.id}?done=added`);
  return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}

export async function removeProvider(langIn: string, id: string, _: FormState): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireFull(lang);
  if (!isId(id)) return null;
  const [used] = await db().select({ id: accreditationRecords.id }).from(accreditationRecords).where(eq(accreditationRecords.providerId, id)).limit(1);
  if (used) return { message: say('This provider has accredited activities, so it cannot be deleted. Hide it from the directory instead.', 'لهذا المزوّد أنشطة معتمدة، فلا يمكن حذفه. يمكنك إخفاؤه من الدليل.') };
  const [p] = await db().select().from(providers).where(eq(providers.id, id));
  const [file] = await db().select({ id: providerFiles.id }).from(providerFiles).where(eq(providerFiles.providerId, id)).limit(1);
  const used2 = (await Promise.all([charges, invoices, payments, providerSignatures, agreements, designs, courseRequests].map((t) => db().select({ id: t.id }).from(t).where(eq(t.providerId, id)).limit(1)))).some((l) => l.length);
  if (p?.organisationId || file || used2) return { message: say('This provider has an account, files or money records, so it cannot be deleted. Mark it as not active instead.', 'لهذا المزوّد حساب أو ملفات أو سجلات مالية، فلا يمكن حذفه. يمكنك جعله غير نشط.') };
  await db().transaction(async (tx) => {
    await tx.delete(messages).where(eq(messages.providerId, id));
    await tx.delete(conversations).where(eq(conversations.providerId, id));
    const [row] = await tx.delete(providers).where(eq(providers.id, id)).returning();
    if (row) await audit({ actorId: me.user.id, action: 'provider.deleted', subjectId: id, detail: { name: row.name } }, tx);
  });
  redirect(`/${lang}/staff/providers`);
}

export async function saveRecord(langIn: string, id: string | null, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireFull(lang);
  const reference = cleanReference(field(d, 'reference', 60)); const title = field(d, 'title', 300); const category = field(d, 'category', 60); const providerId = field(d, 'providerId', 40);
  const issuedOn = field(d, 'issuedOn', 10); const expiresOn = field(d, 'expiresOn', 10); const hours = latin(field(d, 'cpdHours', 10));
  const status = (['active', 'suspended', 'withdrawn'] as const).find((s) => s === field(d, 'status'));
  const errors: Record<string, string> = {};
  if (!/^[A-Z0-9][A-Z0-9/._-]{3,59}$/.test(reference)) errors.reference = say('Use at least 4 characters: English letters, numbers and dashes, with no spaces.', 'استخدم 4 خانات على الأقل: أحرف إنجليزية وأرقام وشرطات من دون مسافات.');
  if (title.length < 3) errors.title = say('Enter the name of the course or activity.', 'أدخل اسم الدورة أو النشاط.');
  if (!serviceBySlug(category)) errors.category = say('Choose a category.', 'اختر الفئة.');
  const [provider] = isId(providerId) ? await db().select().from(providers).where(eq(providers.id, providerId)) : [];
  if (!provider) errors.providerId = say('Choose a provider.', 'اختر المزوّد.');
  if (hours && !(Number(hours) > 0 && Number(hours) < 10_000 && Number.isInteger(Number(hours) * 4))) errors.cpdHours = say('Enter hours in quarters, such as 12 or 7.25.', 'أدخل الساعات بأرباع الساعة، مثل 12 أو 7.25.');
  if (!isDay(issuedOn)) errors.issuedOn = say('Choose a date.', 'اختر التاريخ.');
  if (!isDay(expiresOn)) errors.expiresOn = say('Choose a date.', 'اختر التاريخ.'); else if (isDay(issuedOn) && expiresOn <= issuedOn) errors.expiresOn = say('This must be after the issue date.', 'يجب أن يكون بعد تاريخ الإصدار.');
  if (!status) errors.status = say('Choose a status.', 'اختر الحالة.');
  if (!id && d.get('decided') !== 'on') errors.decided = say('Only add activities that have an approval decision.', 'أضف الأنشطة التي صدر لها قرار بالموافقة فقط.');
  const most = latin(field(d, 'certLimit', 10)); if (most && !/^\d{1,6}$/.test(most)) errors.certLimit = say('Enter a whole number, or leave it empty.', 'أدخل عدداً صحيحاً أو اترك الخانة فارغة.');
  const sale = readSale(d, lang); Object.assign(errors, sale.errors);
  if (!status || !provider || Object.keys(errors).length) return { errors, message: say('Some details need correcting.', 'بعض البيانات تحتاج إلى تصحيح.') };
  if (!id && provider.courseLimit !== null && (await usedCourses(provider)) >= provider.courseLimit) return { errors: { providerId: say(`This company has used all ${provider.courseLimit} courses in its plan. Raise the number in its file first.`, `استخدمت هذه الشركة كل دورات باقتها (${provider.courseLimit}). ارفع العدد في ملفها أولاً.`) } };
  const values = { reference, title, category, providerId, deliveryMode: field(d, 'deliveryMode', 120) || null, cpdHours: hours || null, issuedOn, expiresOn, status, certLimit: most ? Number(most) : null, ...sale.values };
  let saved: typeof accreditationRecords.$inferSelect | undefined;
  try {
    saved = await db().transaction(async (tx) => {
      const [was] = id && isId(id) ? await tx.select().from(accreditationRecords).where(eq(accreditationRecords.id, id)) : [];
      if (id && !was) return undefined;
      const [row] = was ? await tx.update(accreditationRecords).set(values).where(eq(accreditationRecords.id, was.id)).returning() : await tx.insert(accreditationRecords).values(values).returning();
      const fields = was ? Object.keys(values).filter((k) => String(was[k as keyof typeof was] ?? '') !== String(row[k as keyof typeof row] ?? '')) : undefined;
      await audit({ actorId: me.user.id, action: was ? 'record.changed' : 'record.added', subjectId: row.id, detail: { reference, status, provider: provider.name, ...(fields && { fields }), ...(was && was.status !== status && { from: was.status }) } }, tx);
      // The first approved course makes its provider accredited, as in the earlier program.
      if (!was && ['applied', 'pending_payment', 'active'].includes(provider.stage)) {
        const now = await accreditedValues(provider, issuedOn, tx);
        await tx.update(providers).set(now).where(eq(providers.id, provider.id));
        await audit({ actorId: me.user.id, action: 'provider.status', subjectId: provider.id, detail: { name: provider.name, stage: 'accredited', from: provider.stage } }, tx);
        after(() => tellAccredited(provider.organisationId));
      }
      return row;
    });
  } catch (e) {
    if (taken(e)) return { errors: { reference: say('Another activity already has this reference.', 'هذا الرقم مستخدم لنشاط آخر.') } };
    throw e;
  }
  if (!saved) return { message: say('This activity was not found.', 'لم يُعثر على هذا النشاط.') };
  revalidatePath(`/${lang}/staff`, 'layout');
  if (!id) redirect(`/${lang}/staff/courses/${saved.id}?done=1`);
  return { ok: true, message: say('Saved. The public page shows the change now.', 'تم الحفظ، والتغيير ظاهر الآن في الصفحة العامة.') };
}

/** For entries made by mistake. An accreditation that has ended is marked as withdrawn instead, so that people can still look it up. */
export async function removeRecord(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireFull(lang);
  const [row] = isId(id) ? await db().select().from(accreditationRecords).where(eq(accreditationRecords.id, id)) : [];
  if (!row) return { message: say('This activity was not found.', 'لم يُعثر على هذا النشاط.') };
  if (cleanReference(field(d, 'again', 60)) !== row.reference) return { errors: { again: say('This does not match the reference.', 'لا يطابق الرقم المرجعي.') } };
  const [used] = await db().select({ id: certificateBatches.id }).from(certificateBatches).where(eq(certificateBatches.recordId, id)).limit(1);
  if (used) return { message: say('Certificates were issued for this course, so it cannot be deleted. Mark it as withdrawn instead.', 'صدرت شهادات لهذه الدورة، فلا يمكن حذفها. اجعل حالتها «مسحوب».') };
  await db().transaction(async (tx) => {
    await tx.delete(sessionsOnOffer).where(eq(sessionsOnOffer.recordId, id));
    await tx.delete(accreditationRecords).where(eq(accreditationRecords.id, id));
    await audit({ actorId: me.user.id, action: 'record.deleted', subjectId: id, detail: { reference: row.reference, title: row.title, category: row.category, issuedOn: row.issuedOn, expiresOn: row.expiresOn, status: row.status } }, tx);
  });
  redirect(`/${lang}/staff/courses`);
}
