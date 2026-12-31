'use client';

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import type { FormState } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { Picker } from './Picker';
import { ShareLink } from './ShareLink';

const Errors = createContext<Record<string, string>>({});
type Action = (state: FormState, d: FormData) => Promise<FormState>;

/** A form that keeps what was typed when something needs correcting, and moves to the first problem. */
export function ActionForm({ action, submit, busy, children, className = 'btn', resetOnOk, compact, lang = 'en', onOk }: { onOk?: () => void; action: Action; submit: string; busy: string; children?: ReactNode; className?: string; resetOnOk?: boolean; compact?: boolean; lang?: Lang }) {
  const [state, dispatch, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  const note = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!state || !form.current) return;
    const bad = Object.keys(state.errors ?? {});
    const first = [...form.current.elements].find((el) => bad.includes((el as HTMLInputElement).name)) as HTMLElement | undefined;
    if (first) first.focus(); else note.current?.focus();
    if (state.ok && resetOnOk) form.current.reset();
    if (state.ok) onOk?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new answer counts, not a new function
  }, [state, resetOnOk]);
  return (
    <Errors.Provider value={state?.errors ?? {}}>
      <form ref={form} action={dispatch} noValidate className={compact ? 'compact' : undefined}
        onSubmit={(e) => {
          const by = (e.nativeEvent as SubmitEvent).submitter;
          // A button with an address of its own, such as a preview, sends the form there instead.
          if (by?.hasAttribute('data-direct')) return;
          e.preventDefault();
          if (pending) return;
          const d = new FormData(e.currentTarget, by instanceof HTMLButtonElement ? by : undefined);
          startTransition(() => dispatch(d));
        }}>
        {children}
        <div role={state?.ok ? 'status' : 'alert'}>{state?.message && <p ref={note} tabIndex={-1} className={state.ok ? 'notice good' : 'notice bad'}>{state.message}</p>}</div>
        {state?.link && <ShareLink key={state.link.url} lang={lang} link={state.link} />}
        <button className={className} disabled={pending}>{pending ? busy : submit}</button>
      </form>
    </Errors.Provider>
  );
}

/** Saves by itself shortly after typing stops. Saves run one after another, so an older one can never replace a newer one. */
export function SaveForm({ action, children, text }: { action: Action; children: ReactNode; text: { save: string; saving: string; saved: string; waiting: string } }) {
  const [state, dispatch, pending] = useActionState(action, null);
  const [dirty, setDirty] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const send = () => {
    clearTimeout(timer.current);
    if (!form.current) return;
    const d = new FormData(form.current);
    setDirty(false);
    startTransition(() => dispatch(d));
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!dirty && !pending) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, pending]);
  return (
    <Errors.Provider value={state?.errors ?? {}}>
      <form ref={form} action={dispatch} noValidate
        onChange={() => { setDirty(true); clearTimeout(timer.current); timer.current = setTimeout(send, 1200); }}
        onBlur={() => { if (dirty) send(); }}
        onSubmit={(e) => { e.preventDefault(); send(); }}>
        {children}
        <div className="savebar">
          <button className="btn line">{text.save}</button>
          <p role="status">{pending ? text.saving : dirty ? text.waiting : state?.message ? <span className={state.ok ? undefined : 'err'}>{state.message}</span> : text.saved}</p>
        </div>
      </form>
    </Errors.Provider>
  );
}

export function FieldError({ name }: { name: string }) {
  const error = useContext(Errors)[name];
  return error ? <span className="err" id={`${name}-e`}>{error}</span> : null;
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { name: string; label: string; hint?: string; optional?: string };
export function Field({ name, label, hint, optional, ...props }: FieldProps) {
  const error = useContext(Errors)[name];
  const about = [hint && `${name}-h`, error && `${name}-e`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={props.id ?? name}>{label}{optional && <span className="muted" style={{ fontWeight: 400 }}> {optional}</span>}</label>
      {hint && <span className="hint" id={`${name}-h`}>{hint}</span>}
      <input id={name} name={name} aria-invalid={!!error} aria-describedby={about} {...props} />
      <FieldError name={name} />
    </div>
  );
}

type AreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { name: string; label: string; hint?: string; optional?: string };
export function AreaField({ name, label, hint, optional, id = name, ...props }: AreaProps) {
  const error = useContext(Errors)[name];
  const about = [hint && `${id}-h`, error && `${name}-e`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}{optional && <span className="muted" style={{ fontWeight: 400 }}> {optional}</span>}</label>
      {hint && <span className="hint" id={`${id}-h`}>{hint}</span>}
      <textarea id={id} name={name} dir="auto" aria-invalid={!!error} aria-describedby={about} {...props} />
      <FieldError name={name} />
    </div>
  );
}

export function PasswordField({ lang, name = 'password', label, hint, fresh }: { lang: Lang; name?: string; label: string; hint?: string; fresh?: boolean }) {
  const [shown, setShown] = useState(false);
  const error = useContext(Errors)[name];
  const about = [hint && `${name}-h`, error && `${name}-e`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      {hint && <span className="hint" id={`${name}-h`}>{hint}</span>}
      <div className="reveal">
        <input id={name} name={name} type={shown ? 'text' : 'password'} dir="ltr" autoComplete={fresh ? 'new-password' : 'current-password'} autoCapitalize="none" spellCheck={false} aria-invalid={!!error} aria-describedby={about} />
        <button type="button" className="link-btn" aria-pressed={shown} aria-controls={name} onClick={() => setShown(!shown)}>{shown ? (lang === 'ar' ? 'إخفاء' : 'Hide') : lang === 'ar' ? 'إظهار' : 'Show'}</button>
      </div>
      <FieldError name={name} />
    </div>
  );
}

export function SelectField({ name, id = name, label, options, empty, defaultValue = '', autoComplete }: { name: string; id?: string; label: string; options: [string, string][]; empty?: string; defaultValue?: string; autoComplete?: string }) {
  const error = useContext(Errors)[name];
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Picker id={id} name={name} options={options} empty={empty || undefined} defaultValue={defaultValue} autoComplete={autoComplete} aria-invalid={!!error} aria-describedby={error ? `${name}-e` : undefined} />
      <FieldError name={name} />
    </div>
  );
}

export function Tick({ name, children, value, defaultChecked, onChange }: { name: string; children: ReactNode; value?: string; defaultChecked?: boolean; onChange?: (on: boolean) => void }) {
  const error = useContext(Errors)[name];
  return (
    <div>
      <label className="check"><input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} aria-invalid={!!error} aria-describedby={error ? `${name}-e` : undefined} onChange={(e) => onChange?.(e.target.checked)} /><span>{children}</span></label>
      {!value && <FieldError name={name} />}
    </div>
  );
}
