'use server';

import { and, eq, isNull, or } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { db } from '@/db';
import { certificates, surveys } from '@/db/schema';
import { audit } from '@/lib/audit';
import { isCertificateNumber, sameName } from '@/lib/certificates';
import { field, isEmail, words, type FormState } from '@/lib/form';
import { asLang } from '@/lib/i18n';
import { keyWorks, LEARNER_COOKIE, pass, readPass } from '@/lib/learners';
import { mailReady, sendMail } from '@/lib/mail';
import { tooMany, visitor } from '@/lib/throttle';

const star = (d: FormData, k: string) => { const n = Number(field(d, k, 1)); return n >= 1 && n <= 5 ? n : null; };
export async function sendSurvey(langIn: string, number: string, key: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const [c] = isCertificateNumber(number) && keyWorks(number, key) ? await db().select().from(certificates).where(and(eq(certificates.number, number), eq(certificates.status, 'issued'))) : [];
  if (!c) return { message: say('This certificate was not found.', 'لم يُعثر على هذه الشهادة.') };
  const company = star(d, 'company'); if (!company) return { errors: { company: say('Choose from one to five stars.', 'اختر من نجمة إلى خمس نجوم.') }, message: say('Choose the stars for the training company.', 'اختر عدد النجوم لشركة التدريب.') };
  await db().insert(surveys).values({ certificateId: c.id, providerId: c.providerId, recordId: c.recordId, company, trainer: star(d, 'trainer'), icpd: star(d, 'icpd'), comment: field(d, 'comment', 1000) || null }).onConflictDoNothing();
  revalidatePath(`/${lang}/certificate/${number}/${key}`);
  return { ok: true };
}

/** Always gives the same answer, so nobody can learn whether an address has certificates. */
export async function askForLink(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const email = field(d, 'email').toLowerCase();
  if (!isEmail(email)) return { errors: { email: say('Enter an email address such as name@example.com.', 'أدخل بريداً إلكترونياً مثل name@example.com.') } };
  if (!mailReady()) return { message: say('Email is not switched on yet. Please contact us.', 'البريد غير مفعّل بعد. يرجى التواصل معنا.') };
  if (await tooMany(`learner-visitor:${await visitor()}`, 15, 60) || await tooMany(`learner:${email}`, 4, 60)) return { message: say('Too many requests. Try again in an hour.', 'طلبات كثيرة. حاول بعد ساعة.') };
  after(async () => {
    const [c] = await db().select({ name: certificates.learner }).from(certificates).where(and(eq(certificates.learnerEmail, email), eq(certificates.status, 'issued'))).limit(1);
    if (c) await sendMail('learnerLink', { email, name: c.name, language: lang }, `/my-certificates?pass=${pass('link', email, 30)}`);
  });
  return { ok: true, message: say('If certificates were issued to this address, the link is on its way. Check your inbox and the spam folder.', 'إذا صدرت شهادات لهذا البريد، فالرابط في الطريق إليك. راجع بريدك ومجلد الرسائل غير المرغوبة.') };
}

export async function openMine(langIn: string, link: string): Promise<void> {
  const lang = asLang(langIn); const email = readPass('link', link);
  if (email) (await cookies()).set(LEARNER_COOKIE, pass('visit', email, 14 * 24 * 60), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && !/^http:/.test(process.env.SITE_URL ?? ''), path: '/', maxAge: 14 * 86_400 });
  redirect(`/${lang}/my-certificates${email ? '' : '?expired=1'}`);
}
export async function closeMine(langIn: string): Promise<void> { (await cookies()).delete(LEARNER_COOKIE); redirect(`/${asLang(langIn)}/my-certificates`); }

/** Joins an earlier certificate to a confirmed address. It needs the number and the exact name, and never takes one away from another address. */
export async function addMine(langIn: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const email = readPass('visit', (await cookies()).get(LEARNER_COOKIE)?.value);
  if (!email) return { message: say('Your visit has ended. Ask for a new link.', 'انتهت زيارتك. اطلب رابطاً جديداً.') };
  if (await tooMany(`learner-add:${email}`, 10, 60)) return { message: say('Too many tries. Try again in an hour.', 'محاولات كثيرة. حاول بعد ساعة.') };
  const number = field(d, 'number', 40).toUpperCase(); const name = field(d, 'name', 100);
  const [c] = isCertificateNumber(number) ? await db().select().from(certificates).where(and(eq(certificates.number, number), eq(certificates.status, 'issued'))) : [];
  if (!c || sameName(c.learner) !== sameName(name) || (c.learnerEmail && c.learnerEmail !== email)) return { message: say('We could not add this certificate. Check the number and write the name exactly as printed. If it was sent to another address, ask the training provider to change it.', 'تعذّرت إضافة هذه الشهادة. راجع الرقم واكتب الاسم كما هو مطبوع تماماً. وإذا أُرسلت إلى بريد آخر، فاطلب من مزوّد التدريب تغييره.') };
  await db().update(certificates).set({ learnerEmail: email }).where(and(eq(certificates.id, c.id), or(isNull(certificates.learnerEmail), eq(certificates.learnerEmail, email))));
  await audit({ action: 'certificate.email', subjectId: c.id, detail: { number: c.number, by: 'learner' } });
  revalidatePath(`/${lang}/my-certificates`);
  return { ok: true, message: say('Added.', 'تمت الإضافة.') };
}
