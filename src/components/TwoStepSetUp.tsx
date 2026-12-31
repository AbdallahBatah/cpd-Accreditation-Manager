'use client';

import QRCode from 'qrcode';
import { startTransition, useActionState } from 'react';
import type { SetUp } from '@/actions/staff';
import { words, type FormState } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { ActionForm, Field, PasswordField } from './ActionForm';

/** Drawn here rather than sent from the server, so the key never leaves this page. */
function Qr({ text, label }: { text: string; label: string }) {
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules;
  let d = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y * size + x]) d += `M${x + 2} ${y + 2}h1v1h-1z`;
  return <svg className="qr" role="img" aria-label={label} viewBox={`0 0 ${size + 4} ${size + 4}`} shapeRendering="crispEdges"><path fill="#fff" d={`M0 0h${size + 4}v${size + 4}H0z`} /><path d={d} /></svg>;
}

type Props = { lang: Lang; begin: (s: SetUp, d: FormData) => Promise<SetUp>; finish: (s: FormState, d: FormData) => Promise<FormState> };
export function TwoStepSetUp({ lang, begin, finish }: Props) {
  const say = words(lang);
  const [state, dispatch, pending] = useActionState(begin, null);
  if (!state?.uri) {
    return (
      <form action={dispatch} onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); startTransition(() => dispatch(d)); }}>
        <p style={{ marginBottom: '1.4rem' }}>{say('Install an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator or 1Password. Then enter your password to continue.', 'ثبّت تطبيق مصادقة على هاتفك، مثل Google Authenticator أو Microsoft Authenticator أو 1Password، ثم أدخل كلمة مرورك للمتابعة.')}</p>
        <PasswordField lang={lang} label={say('Password', 'كلمة المرور')} />
        <div role="alert">{state?.error && <p className="notice bad">{state.error}</p>}</div>
        <button className="btn" disabled={pending}>{say('Continue', 'متابعة')}</button>
      </form>
    );
  }
  return (
    <ol className="setup">
      <li><h2>{say('Scan this with the app', 'امسح الرمز بالتطبيق')}</h2>
        <Qr text={state.uri} label={say('Set-up code', 'رمز الإعداد')} />
        <p>{say('If you cannot scan it, type this key into the app:', 'إذا تعذّر المسح، فأدخل هذا المفتاح في التطبيق:')}</p>
        <p><code dir="ltr">{state.key?.match(/.{1,4}/g)?.join(' ')}</code></p></li>
      <li><h2>{say('Keep these backup codes', 'احتفظ برموز الاسترداد')}</h2>
        <p>{say('Each one signs you in once if you lose your phone. They are shown only now. Print them or keep them in a password manager.', 'يتيح لك كل رمز الدخول مرة واحدة إذا فقدت هاتفك. تظهر الآن فقط، فاطبعها أو احفظها في برنامج كلمات المرور.')}</p>
        <ul className="codes" dir="ltr">{state.codes?.map((c) => <li key={c}><code>{c}</code></li>)}</ul></li>
      <li><h2>{say('Enter the code from the app', 'أدخل الرمز الظاهر في التطبيق')}</h2>
        <ActionForm action={finish} submit={say('Finish', 'إنهاء')} busy={say('Checking', 'جارٍ التحقق')}>
          <Field name="code" label={say('Six-digit code', 'الرمز المكوّن من ستة أرقام')} inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={7} />
        </ActionForm></li>
    </ol>
  );
}
