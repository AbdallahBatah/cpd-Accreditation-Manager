import type { ReactNode } from 'react';
import { SealField } from '@/components/SealField';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';

/** Narrow page used for registering, messages and links sent by email. */
export function Narrow({ title, lead, children, wide }: { title: string; lead?: ReactNode; children?: ReactNode; wide?: boolean }) {
  return (
    <section className="band sheet"><div className={wide ? 'narrow wide' : 'narrow'}>
      <h1>{title}</h1>
      {lead && <p className="lead">{lead}</p>}
      <div className="sheet-body">{children}</div>
    </div></section>
  );
}

/** Two-part page for signing in and passwords: the form on one side, the living seal on the other. */
export function Gate({ lang, area, title, lead, children }: { lang: Lang; area: 'account' | 'staff'; title: string; lead?: ReactNode; children?: ReactNode }) {
  const say = words(lang); const staff = area === 'staff';
  return (
    <section className={staff ? 'gate staff' : 'gate'}>
      <div className="gate-form"><div>
        <h1>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
        <div className="sheet-body">{children}</div>
      </div></div>
      <div className="gate-side on-navy">
        <SealField onNavy pauseLabel={say('Pause motion', 'إيقاف الحركة')} playLabel={say('Play motion', 'تشغيل الحركة')} />
        <div className="seal-slot" data-seal-slot />
        <div data-hero-copy>
          <h2>{staff ? say('For ICPD staff only', 'لموظفي ICPD فقط') : say('Your organisation, in one place', 'مؤسستك في مكان واحد')}</h2>
          <p>{staff
            ? say('You sign in with a password and a code from your phone. Sign-ins and changes are recorded.', 'تدخل بكلمة مرور ورمز من هاتفك. وتُسجَّل عمليات الدخول والتغييرات.')
            : say('Keep your details up to date and see which devices are signed in. Having an account does not mean you are accredited.', 'حدّث بياناتك واعرف الأجهزة المتصلة بحسابك. وجود حساب لا يعني حصولك على الاعتماد.')}</p>
        </div>
      </div>
    </section>
  );
}
