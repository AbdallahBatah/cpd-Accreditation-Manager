import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';
import { db } from '@/db';
import { outboundEmails } from '@/db/schema';
import type { Lang, T } from './i18n';
import { site } from './site';

export const mailReady = () => !!process.env.SMTP_URL && !!process.env.MAIL_FROM;

type Template = { subject: T; lines: T[]; button?: T };
const x = (en: string, ar: string): T => ({ en, ar });
const ignore = x('If this was not you, you can ignore this email.', 'إذا لم تكن أنت من طلب ذلك، فتجاهل هذه الرسالة.');

const templates = {
  confirm: {
    subject: x('Confirm your email address', 'أكّد بريدك الإلكتروني'),
    lines: [x('Use the button below to confirm this address and open your International CPD account. The link works once and expires after 24 hours.', 'استخدم الزر أدناه لتأكيد هذا البريد وفتح حسابك لدى International CPD. يعمل الرابط مرة واحدة وتنتهي صلاحيته بعد 24 ساعة.'), ignore],
    button: x('Confirm my email', 'تأكيد بريدي'),
  },
  exists: {
    subject: x('You already have an account', 'لديك حساب بالفعل'),
    lines: [x('Someone tried to open an International CPD account with this address, but it already has one. You can sign in, or choose a new password from the sign-in page.', 'حاول شخص ما فتح حساب لدى International CPD بهذا البريد، لكن له حساباً بالفعل. يمكنك تسجيل الدخول أو اختيار كلمة مرور جديدة من صفحة الدخول.'), ignore],
    button: x('Sign in', 'تسجيل الدخول'),
  },
  ready: {
    subject: x('Your account is ready', 'حسابك جاهز'),
    lines: [x('Your email address is confirmed and you can sign in. Opening an account does not make you or your activities accredited.', 'تم تأكيد بريدك ويمكنك تسجيل الدخول. فتح الحساب لا يعني أنك أو أنشطتك حاصلون على الاعتماد.')],
    button: x('Sign in', 'تسجيل الدخول'),
  },
  reset: {
    subject: x('Choose a new password', 'اختر كلمة مرور جديدة'),
    lines: [x('Use the button below to choose a new password. The link works once and expires after one hour.', 'استخدم الزر أدناه لاختيار كلمة مرور جديدة. يعمل الرابط مرة واحدة وتنتهي صلاحيته بعد ساعة واحدة.'), ignore],
    button: x('Choose a new password', 'اختر كلمة مرور جديدة'),
  },
  changed: {
    subject: x('Your password was changed', 'تم تغيير كلمة مرورك'),
    lines: [x('The password for your International CPD account has just been changed. If you did not do this, choose a new password now and contact us.', 'تم للتو تغيير كلمة مرور حسابك لدى International CPD. إذا لم تفعل ذلك، فاختر كلمة مرور جديدة الآن وتواصل معنا.')],
    button: x('Choose a new password', 'اختر كلمة مرور جديدة'),
  },
  invite: {
    subject: x('Your International CPD staff account', 'حساب الموظف الخاص بك في International CPD'),
    lines: [x('A staff account has been made for you. Use the button below to choose your password, then set up an authenticator app on your phone. The link works once and expires after 72 hours.', 'أُنشئ لك حساب موظف. استخدم الزر أدناه لاختيار كلمة مرورك، ثم اربط تطبيق المصادقة على هاتفك. يعمل الرابط مرة واحدة وتنتهي صلاحيته بعد 72 ساعة.')],
    button: x('Set up my account', 'إعداد حسابي'),
  },
  clientInvite: {
    subject: x('Your invitation to International CPD', 'دعوتك إلى International CPD'),
    lines: [x('An account has been prepared for you. Use the button below to choose your password. The link works once and expires after 7 days. Having an account does not make you or your activities accredited.', 'جهّزنا لك حساباً. استخدم الزر أدناه لاختيار كلمة مرورك. يعمل الرابط مرة واحدة وتنتهي صلاحيته بعد 7 أيام. وجود الحساب لا يعني أنك أو أنشطتك حاصلون على الاعتماد.')],
    button: x('Open my account', 'افتح حسابي'),
  },
  appReady: {
    subject: x('Your application is ready to send', 'طلبك جاهز للإرسال'),
    lines: [x('The fee for your accreditation application is settled. Sign in, check that every part is complete, and send it. Payment does not mean that your activities are accredited.', 'سُوّيت رسوم طلب الاعتماد. سجّل الدخول وتأكد من اكتمال كل الأجزاء، ثم أرسل الطلب. سداد الرسوم لا يعني حصول أنشطتك على الاعتماد.')],
    button: x('Open my application', 'افتح طلبي'),
  },
  appReceived: {
    subject: x('We have your application', 'استلمنا طلبك'),
    lines: [x('Your accreditation application has arrived. We will check that nothing is missing and contact you if we need anything else.', 'وصلنا طلب الاعتماد الخاص بك. سنتأكد من عدم وجود نواقص، ونتواصل معك إذا احتجنا إلى أي شيء آخر.')],
    button: x('Open my application', 'افتح طلبي'),
  },
  appItems: {
    subject: x('We need something for your application', 'نحتاج منك استكمال طلبك'),
    lines: [x('We checked your application and some points need an answer from you. Sign in to see each one and the date we need it by.', 'راجعنا طلبك، وهناك نقاط تحتاج إلى رد منك. سجّل الدخول لترى كل نقطة والتاريخ المطلوب.')],
    button: x('See what is needed', 'اعرض المطلوب'),
  },
  appComplete: {
    subject: x('Your application is complete', 'طلبك مكتمل'),
    lines: [x('Nothing is missing from your application, and it is now waiting for assessment. This is not an accreditation decision.', 'لا توجد نواقص في طلبك، وهو الآن بانتظار التقييم. هذا ليس قراراً بالاعتماد.')],
    button: x('Open my application', 'افتح طلبي'),
  },
} satisfies Record<string, Template>;

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const holder = globalThis as unknown as { icpdMail?: Transporter };

/** Sends one message and logs the outcome. Returns false instead of failing, so callers decide what to tell the person. */
export async function sendMail(name: keyof typeof templates, to: { email: string; name: string; language: string }, path: string) {
  const lang: Lang = to.language === 'ar' ? 'ar' : 'en';
  const t: Template = templates[name];
  const url = `${site.url}/${lang}${path}`;
  const hello = lang === 'ar' ? `مرحباً ${to.name}،` : `Hello ${to.name},`;
  const lines = t.lines.map((l) => l[lang]);
  const button = t.button?.[lang];
  let error: string | null = null;
  try {
    holder.icpdMail ??= nodemailer.createTransport(process.env.SMTP_URL, { connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 } as object);
    await holder.icpdMail.sendMail({
      from: process.env.MAIL_FROM,
      to: { name: to.name, address: to.email },
      subject: t.subject[lang],
      text: [hello, ...lines, `${button}: ${url}`, 'International CPD Ltd'].join('\n\n'),
      html: `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><body style="margin:0;padding:24px;background:#f2f3f9;font-family:Arial,sans-serif;color:#262a4d;font-size:16px;line-height:1.7"><div style="max-width:560px;margin:auto;background:#fff;border:1px solid #cdd0e2;padding:28px"><p style="margin:0 0 16px;color:#1a205f;font-weight:bold" dir="ltr">International CPD</p><p>${esc(hello)}</p>${lines.map((l) => `<p>${esc(l)}</p>`).join('')}<p style="margin:24px 0"><a href="${esc(url)}" style="background:#b30f16;color:#fff;padding:12px 22px;text-decoration:none;border-radius:3px;display:inline-block">${esc(button ?? '')}</a></p><p style="font-size:13px;color:#565b7e;word-break:break-all" dir="ltr">${esc(url)}</p></div></body></html>`,
    });
  } catch (e) {
    error = e instanceof Error ? e.message.slice(0, 300) : 'unknown error';
    console.error(`Could not send the "${name}" email:`, error);
  }
  await db().insert(outboundEmails).values({ recipient: to.email, template: name, language: lang, sent: !error, error }).catch(() => {});
  return !error;
}
