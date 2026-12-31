import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, arrayContains, eq, isNull, or } from 'drizzle-orm';
import nodemailer, { type Transporter } from 'nodemailer';
import { db } from '@/db';
import { outboundEmails, staffMembers, users } from '@/db/schema';
import type { Lang, T } from './i18n';
import { site } from './site';

/** Resend needs only its key. Any other provider needs SMTP_URL and MAIL_FROM. */
const resendKey = () => process.env.RESEND_API_KEY?.trim();
const sender = () => process.env.MAIL_FROM?.trim() || (resendKey() ? 'International CPD <accounts@intcpd.uk>' : '');
export const mailReady = () => (!!resendKey() || !!process.env.SMTP_URL) && !!sender();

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
  resetByStaff: {
    subject: x('Choose a new password', 'اختر كلمة مرور جديدة'),
    lines: [x('We made this link so that you can choose a new password for your International CPD account. It works once and expires after 24 hours.', 'جهّزنا لك هذا الرابط لاختيار كلمة مرور جديدة لحسابك لدى International CPD. يعمل مرة واحدة وتنتهي صلاحيته بعد 24 ساعة.')],
    button: x('Choose a new password', 'اختر كلمة مرور جديدة'),
  },
  accredited: {
    subject: x('You are now accredited', 'حصلت على الاعتماد'),
    lines: [x('Your International CPD accreditation is recorded. Sign in to see your accredited courses and issue their certificates.', 'سُجّل اعتمادك لدى International CPD. سجّل الدخول لترى دوراتك المعتمدة وتصدر شهاداتها.')],
    button: x('Open my courses', 'افتح دوراتي'),
  },
  staffEnquiry: {
    subject: x('New enquiry on the website', 'استفسار جديد من الموقع'),
    lines: [x('Someone has sent a message through the contact form. Sign in to read it.', 'أرسل أحدهم رسالة من نموذج التواصل. سجّل الدخول لقراءتها.')],
    button: x('Open enquiries', 'افتح الاستفسارات'),
  },
  staffQuote: {
    subject: x('An application needs a quotation', 'طلب اعتماد بانتظار عرض السعر'),
    lines: [x('A client has added their activities and asked for a quotation.', 'أضاف أحد العملاء أنشطته وطلب عرض سعر.')],
    button: x('Open the application', 'افتح الطلب'),
  },
  staffApplication: {
    subject: x('An application has arrived', 'وصل طلب اعتماد'),
    lines: [x('A client has sent an application. It needs to be checked for missing items.', 'أرسل أحد العملاء طلب اعتماد، ويحتاج إلى فحص النواقص.')],
    button: x('Open the application', 'افتح الطلب'),
  },
  test: {
    subject: x('Test message', 'رسالة تجربة'),
    lines: [x('If you can read this, the website can send email.', 'إذا وصلتك هذه الرسالة، فالموقع يستطيع إرسال البريد.')],
    button: x('Open the dashboard', 'افتح لوحة التحكم'),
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
  invoice: {
    subject: x('You have a new invoice', 'لديك فاتورة جديدة'),
    lines: [x('A new invoice is ready in your International CPD account. Sign in to open it. We never send new bank details by email, so contact us if a message asks you to pay somewhere else.', 'صدرت فاتورة جديدة في حسابك لدى International CPD. سجّل الدخول لفتحها. لا نرسل بيانات بنكية جديدة بالبريد أبداً، فتواصل معنا إذا طلبت منك رسالة الدفع إلى حساب آخر.')],
    button: x('Open my invoices', 'افتح فواتيري'),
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
  renewSoon: {
    subject: x('Your accreditation ends soon', 'اعتمادك ينتهي قريباً'),
    lines: [x('Your International CPD accreditation is close to its end date. After that date you cannot issue certificates until it is renewed.', 'اقترب تاريخ انتهاء اعتمادك لدى International CPD. بعد هذا التاريخ لن تستطيع إصدار الشهادات حتى تجدده.')],
    button: x('Ask to renew', 'اطلب التجديد'),
  },
  renewEnded: {
    subject: x('Your accreditation has ended', 'انتهى اعتمادك'),
    lines: [x('Your International CPD accreditation has ended, so certificates cannot be issued and your badge shows that it is no longer current. You can still ask us to renew it.', 'انتهى اعتمادك لدى International CPD، فلا يمكن إصدار الشهادات، وتُظهر شارتك أن الاعتماد لم يعد سارياً. ما زال بإمكانك طلب التجديد.')],
    button: x('Ask to renew', 'اطلب التجديد'),
  },
  billSoon: {
    subject: x('A payment is due soon', 'موعد دفعة يقترب'),
    lines: [x('This is a reminder of a payment that is due soon. If you have already paid, thank you, there is nothing to do.', 'نذكّرك بدفعة يقترب موعدها. إذا كنت قد دفعتها فشكراً لك، ولا يلزمك شيء.')],
    button: x('Open the invoice', 'افتح الفاتورة'),
  },
  billLate: {
    subject: x('A payment is overdue', 'دفعة متأخرة'),
    lines: [x('The date for this payment has passed and we have not recorded it yet. If you have paid, reply with the date and reference so that we can check.', 'مضى موعد هذه الدفعة ولم نسجّل وصولها بعد. إذا كنت قد دفعت، فأرسل إلينا التاريخ والمرجع لنتحقق.')],
    button: x('Open the invoice', 'افتح الفاتورة'),
  },
  tasksDue: {
    subject: x('Your tasks for today', 'مهامك لهذا اليوم'),
    lines: [x('You have tasks that are due today or earlier.', 'لديك مهام موعدها اليوم أو قبله.')],
    button: x('Open my tasks', 'افتح مهامي'),
  },
  certificate: {
    subject: x('Your certificate is ready', 'شهادتك جاهزة'),
    lines: [x('Your training provider has issued your CPD certificate. Use the button to download it, add it to LinkedIn or rate the training. The link is yours, so do not share it. To let others check the certificate, give them its number.', 'أصدر مزوّد التدريب شهادة CPD الخاصة بك. من الزر يمكنك تنزيلها أو إضافتها إلى LinkedIn أو تقييم التدريب. هذا الرابط خاص بك فلا تشاركه. وليتحقق غيرك من الشهادة، أعطه رقمها.')],
    button: x('Open my certificate', 'افتح شهادتي'),
  },
  learnerLink: {
    subject: x('Open your certificates', 'افتح شهاداتك'),
    lines: [x('Use the button to see every certificate issued to this email address, with your CPD hours. The link expires after 30 minutes.', 'من الزر ترى كل الشهادات الصادرة لهذا البريد مع ساعات CPD الخاصة بك. تنتهي صلاحية الرابط بعد 30 دقيقة.'), ignore],
    button: x('See my certificates', 'اعرض شهاداتي'),
  },
  staffPapers: {
    subject: x('A provider has returned a document', 'أعاد أحد المزوّدين مستنداً'),
    lines: [x('A provider has sent back a template or uploaded a document for you to check.', 'أعاد أحد المزوّدين نموذجاً أو رفع مستنداً لتراجعوه.')],
    button: x('Open the documents', 'افتح المستندات'),
  },
  resourceSent: {
    subject: x('A document is waiting for you', 'لديك مستند بانتظارك'),
    lines: [x('There is a document in your account for you to read, complete or correct.', 'في حسابك مستند لتقرأه أو تعبّئه أو تصحّحه.')],
    button: x('Open your documents', 'افتح مستنداتك'),
  },
  staffCourse: {
    subject: x('A provider has sent a course', 'أرسل أحد المزوّدين دورة'),
    lines: [x('A provider is asking for a new course, or has sent the documents you asked for.', 'يطلب أحد المزوّدين اعتماد دورة جديدة، أو أرسل المستندات التي طلبتموها.')],
    button: x('Open the request', 'افتح الطلب'),
  },
  courseUpdate: {
    subject: x('News about your course request', 'جديد في طلب دورتك'),
    lines: [x('Your request for this course has moved forward. Sign in to see the next step.', 'تقدّم طلبك لهذه الدورة. سجّل الدخول لترى الخطوة التالية.')],
    button: x('Open your request', 'افتح طلبك'),
  },
  newMessage: {
    subject: x('You have a new message', 'لديك رسالة جديدة'),
    lines: [x('International CPD has sent you a message. Sign in to read it and reply.', 'أرسلت إليك International CPD رسالة. سجّل الدخول لقراءتها والرد عليها.')],
    button: x('Open the conversation', 'افتح المحادثة'),
  },
  staffMessage: {
    subject: x('A client has sent a message', 'رسالة جديدة من عميل'),
    lines: [x('A client is waiting for a reply.', 'أحد العملاء بانتظار الرد.')],
    button: x('Open the conversation', 'افتح المحادثة'),
  },
  agreement: {
    subject: x('An agreement is waiting for your signature', 'اتفاقية بانتظار توقيعك'),
    lines: [x('International CPD has sent you an agreement. Sign in, read it in full, and sign it if you agree.', 'أرسلت إليك International CPD اتفاقية. سجّل الدخول واقرأها كاملة، ثم وقّعها إذا وافقت.')],
    button: x('Read the agreement', 'اقرأ الاتفاقية'),
  },
  staffSigned: {
    subject: x('An agreement has been answered', 'وصل رد على اتفاقية'),
    lines: [x('A company has signed or declined an agreement.', 'وقّعت إحدى الشركات اتفاقية أو رفضتها.')],
    button: x('Open the agreements', 'افتح الاتفاقيات'),
  },
} satisfies Record<string, Template>;

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const holder = globalThis as unknown as { icpdMail?: Transporter };

type Message = { to: { name: string; address: string }; subject: string; text: string; html: string };
async function deliver(m: Message) {
  const key = resendKey(); const replyTo = site.email || undefined;
  if (!key) {
    holder.icpdMail ??= nodemailer.createTransport(process.env.SMTP_URL, { connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 } as object);
    await holder.icpdMail.sendMail({ from: sender(), replyTo, ...m });
    return;
  }
  const once = randomUUID();
  for (let turn = 1; ; turn++) {
    const r = await fetch(`${process.env.RESEND_API_URL || 'https://api.resend.com'}/emails`, {
      method: 'POST', signal: AbortSignal.timeout(15_000),
      // The same key on a second try means the message is never sent twice.
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'user-agent': 'icpd-website', 'idempotency-key': once },
      body: JSON.stringify({ from: sender(), to: [m.to.address], subject: m.subject, text: m.text, html: m.html, reply_to: replyTo }),
    });
    if (r.ok) return;
    if (turn < 3 && (r.status === 429 || r.status >= 500)) { await new Promise((next) => setTimeout(next, turn * 1200)); continue; }
    const said = (await r.json().catch(() => null)) as { message?: string } | null;
    throw new Error(`Resend answered ${r.status}: ${said?.message ?? 'no reason given'}`);
  }
}

/** Tells the staff whose work this is. The message holds no client details, only a link to sign in and look. */
export async function tellStaff(name: 'staffEnquiry' | 'staffQuote' | 'staffApplication' | 'staffMessage' | 'staffSigned' | 'staffCourse' | 'staffPapers', roles: ('sales' | 'finance' | 'administration')[] | 'full', path: string) {
  if (!mailReady()) return;
  try {
    const people = await db().select({ email: users.email, name: users.name, language: users.language }).from(staffMembers).innerJoin(users, eq(users.id, staffMembers.userId))
      .where(and(isNull(users.disabledAt), eq(users.emailVerified, true), roles === 'full' ? arrayContains(staffMembers.roles, ['sales', 'finance', 'administration', 'system']) : or(...roles.map((r) => arrayContains(staffMembers.roles, [r])))));
    for (const p of people) await sendMail(name, p, path);
  } catch (e) { console.error('Could not tell staff:', e instanceof Error ? e.message.slice(0, 200) : 'unknown error'); }
}

/** Sends one message and logs the outcome. Returns false instead of failing, so callers decide what to tell the person. */
export async function sendMail(name: keyof typeof templates, to: { email: string; name: string; language: string }, path: string, facts: string[] = []) {
  const lang: Lang = to.language === 'ar' ? 'ar' : 'en';
  const t: Template = templates[name];
  const url = `${site.url}/${lang}${path}`;
  const hello = lang === 'ar' ? `مرحباً ${to.name}،` : `Hello ${to.name},`;
  const lines = [...t.lines.map((l) => l[lang]).slice(0, 1), ...facts, ...t.lines.map((l) => l[lang]).slice(1)];
  const button = t.button?.[lang];
  let error: string | null = null;
  try {
    await deliver({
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
