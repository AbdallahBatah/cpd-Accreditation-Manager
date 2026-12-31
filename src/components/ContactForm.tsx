'use client';

import { Picker } from './Picker';
import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import type { Service } from '@/content/services';
import type { Lang } from '@/lib/i18n';

const kinds = [
  ['quotation', 'Request a quotation', 'طلب عرض سعر'],
  ['question', 'Ask a question', 'طرح سؤال'],
  ['renewal', 'Renew or change an accreditation', 'تجديد اعتماد أو تغييره'],
  ['record', 'Report a reference or a misleading claim', 'الإبلاغ عن رقم مرجعي أو ادعاء مضلل'],
  ['complaint', 'Make a complaint', 'تقديم شكوى'],
  ['appeal', 'Appeal an accreditation decision', 'التظلّم من قرار اعتماد'],
  ['privacy', 'Ask about my personal data', 'الاستفسار عن بياناتي الشخصية'],
] as const;

const hints: Record<string, [string, string]> = {
  quotation: ['Tell us about the activities, the language you deliver in and any date you are working towards.', 'أخبرنا عن الأنشطة ولغة التقديم وأي موعد تعمل على أساسه.'],
  renewal: ['Give the accreditation reference and say what is changing or when the term ends.', 'اذكر الرقم المرجعي للاعتماد وما الذي سيتغير أو متى تنتهي المدة.'],
  record: ['Give the reference and say where you saw it.', 'اذكر الرقم المرجعي وأين رأيته.'],
  complaint: ['Say what happened, when, and what you would like us to do.', 'اذكر ما حدث ومتى وما الذي تريد أن نفعله.'],
  appeal: ['Give the decision reference, your grounds and the evidence we should look at.', 'اذكر مرجع القرار وأسباب التظلّم والأدلة التي ينبغي أن ننظر فيها.'],
  privacy: ['Say what you would like us to do with your data.', 'اذكر ما الذي تريد أن نفعله ببياناتك.'],
};

export function ContactForm({ lang, services, initialKind, initialService, referral = '' }: { lang: Lang; referral?: string; services: Pick<Service, 'slug' | 'name'>[]; initialKind: string; initialService: string }) {
  const ar = lang === 'ar';
  const say = (en: string, arabic: string) => (ar ? arabic : en);
  const [kind, setKind] = useState(kinds.some(([k]) => k === initialKind) ? initialKind : 'quotation');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState('');
  const doneRef = useRef<HTMLDivElement>(null);
  const messages: Record<string, string> = {
    name: say('Enter your name.', 'أدخل اسمك.'),
    email: say('Enter an email address such as name@example.com.', 'أدخل بريداً إلكترونياً مثل name@example.com.'),
    message: say('Write at least a sentence so we can help.', 'اكتب جملة واحدة على الأقل لنتمكن من مساعدتك.'),
    activityCount: say('Enter a whole number from 1 to 5000.', 'أدخل عدداً صحيحاً من 1 إلى 5000.'),
  };

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = new FormData(form);
    const text = (k: string) => String(d.get(k) ?? '').trim();
    const count = text('activityCount');
    const bad: Record<string, string> = {};
    if (text('name').length < 2) bad.name = messages.name;
    if (!/^\S+@\S+\.\S+$/.test(text('email'))) bad.email = messages.email;
    if (text('message').length < 10) bad.message = messages.message;
    if (count && !(Number.isInteger(Number(count)) && Number(count) >= 1 && Number(count) <= 5000)) bad.activityCount = messages.activityCount;
    setErrors(bad); setFailure('');
    const first = Object.keys(bad)[0];
    if (first) { (form.elements.namedItem(first) as HTMLElement | null)?.focus(); return; }

    setState('sending');
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: lang, kind, name: text('name'), email: text('email'), organisation: text('organisation'), country: text('country'),
          services: d.getAll('services').map(String), activityCount: count ? Number(count) : null, message: text('message'), referral: text('referral'), website: text('website'),
        }),
      });
      if (res.ok) { setState('sent'); requestAnimationFrame(() => doneRef.current?.focus()); return; }
      const body = await res.json().catch(() => ({}));
      if (res.status === 400) setErrors(Object.fromEntries((body.fields ?? []).filter((f: string) => messages[f]).map((f: string) => [f, messages[f]])));
      setFailure(res.status === 429
        ? say('You have sent several messages in the last hour. Please wait before sending another.', 'أرسلت عدة رسائل خلال الساعة الماضية. يرجى الانتظار قبل إرسال رسالة أخرى.')
        : res.status === 400 ? say('Some details need correcting.', 'بعض البيانات تحتاج إلى تصحيح.')
        : say('Your message was not saved because of a problem on our side. What you typed is still here, so please try again shortly.', 'لم تُحفظ رسالتك بسبب مشكلة لدينا. ما كتبته ما زال موجوداً، فحاول مرة أخرى بعد قليل.'));
    } catch {
      setFailure(say('We could not reach the server. Check your connection and try again.', 'تعذّر الوصول إلى الخادم. تحقق من اتصالك وحاول مرة أخرى.'));
    }
    setState('idle');
  }

  if (state === 'sent') {
    return <div className="notice" ref={doneRef} tabIndex={-1}><h2 style={{ fontSize: '1.4rem' }}>{say('Your message has been received', 'وصلتنا رسالتك')}</h2>
      <p style={{ marginTop: '.6rem' }}>{say('We will reply to the email address you gave.', 'سنرد عليك على البريد الإلكتروني الذي أدخلته.')}</p>
      {kind === 'quotation' && <p>{say('While you wait, you can ', 'وفي أثناء ذلك يمكنك ')}<Link href={`/${lang}/readiness${initialService ? `?category=${initialService}` : ''}`}>{say('start collecting your evidence', 'البدء بجمع أدلتك')}</Link>.</p>}</div>;
  }

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="field">
      <label htmlFor={name}>{label}{!props.required && <span className="muted" style={{ fontWeight: 400 }}> {say('(optional)', '(اختياري)')}</span>}</label>
      <input id={name} name={name} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-e` : undefined} {...props} />
      {errors[name] && <span className="err" id={`${name}-e`}>{errors[name]}</span>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate>
      <div className="field"><label htmlFor="kind">{say('What would you like to do?', 'ماذا تريد أن تفعل؟')}</label>
        <Picker id="kind" value={kind} onChange={(e) => setKind(e.target.value)} options={kinds.map(([k, en, arabic]) => [k, say(en, arabic)])} /></div>
      <div className="pair">
        {field('name', say('Your name', 'الاسم'), { required: true, autoComplete: 'name', maxLength: 120 })}
        {field('email', say('Email', 'البريد الإلكتروني'), { required: true, type: 'email', autoComplete: 'email', maxLength: 200, dir: 'ltr' })}
        {field('organisation', say('Organisation', 'المؤسسة'), { autoComplete: 'organization', maxLength: 160 })}
        {field('country', say('Country', 'البلد'), { autoComplete: 'country-name', maxLength: 80 })}
      </div>
      {kind === 'quotation' && <>
        <fieldset><legend>{say('What do you want accredited?', 'ما الذي تريد اعتماده؟')}</legend>
          <div className="checks">{services.map((s) => <label className="check" key={s.slug}><input type="checkbox" name="services" value={s.slug} defaultChecked={s.slug === initialService} /><span>{s.name[lang]}</span></label>)}</div></fieldset>
        {field('activityCount', say('How many activities in total?', 'كم عدد الأنشطة إجمالاً؟'), { type: 'number', min: 1, max: 5000, inputMode: 'numeric' })}
        {field('referral', say('Referral code', 'كود الإحالة'), { defaultValue: referral, maxLength: 20, dir: 'ltr', autoComplete: 'off' })}
      </>}
      {kind !== 'quotation' && initialService && <input type="hidden" name="services" value={initialService} />}
      <div className="field"><label htmlFor="message">{say('Your message', 'رسالتك')}</label>
        <span className="hint" id="message-h">{hints[kind] && `${say(...hints[kind])} `}{say('Please do not include course files, identity documents or bank details.', 'يرجى عدم إدراج ملفات الدورات أو وثائق الهوية أو البيانات البنكية.')}</span>
        <textarea id="message" name="message" required maxLength={4000} aria-invalid={!!errors.message} aria-describedby={errors.message ? 'message-h message-e' : 'message-h'} />
        {errors.message && <span className="err" id="message-e">{errors.message}</span>}</div>
      <div className="trap" aria-hidden="true"><label htmlFor="website">Website</label><input id="website" name="website" tabIndex={-1} autoComplete="off" /></div>
      <p style={{ marginBottom: '1.3rem' }}>{say('We use these details to reply to you. Read our ', 'نستخدم هذه البيانات للرد عليك. اطلع على ')}<Link href={`/${lang}/privacy`}>{say('privacy notice', 'إشعار الخصوصية')}</Link>.</p>
      <div role="alert">{failure && <p className="notice bad" style={{ marginBottom: '1.2rem' }}>{failure}</p>}</div>
      <button className="btn" disabled={state === 'sending'}>{state === 'sending' ? say('Sending', 'جارٍ الإرسال') : say('Send message', 'أرسل الرسالة')}</button>
    </form>
  );
}
