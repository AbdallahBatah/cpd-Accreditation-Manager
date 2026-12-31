import type { Lang } from '@/lib/i18n';

export function Lookup({ lang, value = '', id = 'ref' }: { lang: Lang; value?: string; id?: string }) {
  const ar = lang === 'ar';
  return (
    <form className="lookup" action={`/${lang}/verify`} method="get" role="search">
      <div className="field">
        <label htmlFor={id}>{ar ? 'رقم الشهادة أو الاعتماد' : 'Certificate or accreditation number'}</label>
        <input id={id} name="ref" required maxLength={60} defaultValue={value} autoComplete="off" spellCheck={false} dir="ltr" />
      </div>
      <button className="btn">{ar ? 'تحقّق' : 'Check'}</button>
    </form>
  );
}
