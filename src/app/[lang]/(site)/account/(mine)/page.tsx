import { desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { StatusTag } from '@/components/ApplicationParts';
import { StageTag } from '@/components/ProviderParts';
import { day } from '@/components/RecordResult';
import { Rows } from '@/components/ui';
import { countryName } from '@/content/countries';
import { db } from '@/db';
import { applications } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { statusText } from '@/lib/applications';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { addDays, issueBlock, providerOf, today } from '@/lib/providers';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'حسابي' : 'My account' });
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { user, organisation: o } = await requireClient(lang);
  const [app] = await db().select().from(applications).where(eq(applications.organisationId, o.id)).orderBy(desc(applications.updatedAt)).limit(1);
  const current = app && app.status !== 'cancelled' ? app : null;
  const p = await providerOf(o.id); const accredited = p?.stage === 'accredited'; const block = p && issueBlock(p); const left = p?.accreditedUntil ?? '';
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say(`Welcome, ${user.name}`, `مرحباً ${user.name}`)}</h1>
      <div className="split lean">
        <div className="stack">
          <h2 className="mid">{say('Accreditation', 'الاعتماد')}</h2>
          <p>{p && p.stage !== 'applied' ? <StageTag p={p} lang={lang} /> : <span className="status plainly">{say('No active accreditation', 'لا يوجد اعتماد سارٍ')}</span>}</p>
          {accredited ? <>
            <Rows tight rows={[...(p.number ? [[say('Accreditation number', 'رقم الاعتماد'), <bdi key="n">{p.number}</bdi>] as [string, React.ReactNode]] : []), ...(left ? [[say('Valid until', 'سارٍ حتى'), day(left, lang)] as [string, string]] : [])]} />
            {left && left >= today() && left <= addDays(today(), 60) && <p className="notice">{say('Your accreditation ends soon. ', 'ينتهي اعتمادك قريباً. ')}<Link href={`/${lang}/contact`}>{say('Ask us about renewal', 'تواصل معنا للتجديد')}</Link></p>}
            {block ? <p className="notice bad">{block[lang]}</p> : <p><Link className="btn" href={`/${lang}/account/certificates`}>{say('Courses and certificates', 'الدورات والشهادات')}</Link></p>}
          </> : block && (!p.active || p.stage === 'suspended') ? <p className="notice bad">{block[lang]}</p> : <p>{say('Your email is confirmed and your account is open. That is separate from accreditation, which needs an application and an independent decision.', 'بريدك مؤكد وحسابك مفتوح. وهذا منفصل عن الاعتماد الذي يحتاج إلى طلب وقرار مستقل.')}</p>}
        </div>
        <div className="frame"><div className="in stack">
          {current ? <>
            <div className="title-line"><h2 className="mid">{say(`Application ${current.number}`, `الطلب ${current.number}`)}</h2><StatusTag status={current.status} lang={lang} /></div>
            <p>{statusText[current.status].client[lang]}</p>
            <div className="actions"><Link className="btn" href={`/${lang}/account/applications/${current.id}`}>{say('Open the application', 'افتح الطلب')}</Link></div>
          </> : <>
            <h2 className="mid">{say('Next: start your application', 'الخطوة التالية: ابدأ طلبك')}</h2>
            <p>{say('Add your activities, fill in their details and upload your evidence. Everything is saved as you go.', 'أضف أنشطتك واملأ بياناتها وارفع أدلتك. ويُحفظ كل شيء أثناء العمل.')}</p>
            <div className="actions"><Link className="btn" href={`/${lang}/account/applications`}>{say('Start an application', 'ابدأ طلباً')}</Link><Link className="btn line" href={`/${lang}/readiness`}>{say('Open the evidence checklist', 'افتح قائمة الأدلة')}</Link></div>
          </>}
        </div></div>
      </div>
      <h2 className="mid" style={{ margin: '3.5rem 0 1rem' }}>{say('Your details', 'بياناتك')}</h2>
      <Rows rows={[
        [say('Name', 'الاسم'), <bdi key="n">{o.legalName}</bdi>],
        [say('Account type', 'نوع الحساب'), o.kind === 'organisation' ? say('Organisation', 'مؤسسة') : say('Individual', 'فرد')],
        [say('Country', 'البلد'), countryName(o.country, lang)],
        [say('Email', 'البريد الإلكتروني'), <bdi key="e">{user.email}</bdi>],
      ]} />
      <p style={{ marginTop: '1.2rem' }}><Link href={`/${lang}/account/profile`}>{say('See or change your details', 'عرض بياناتك أو تعديلها')}</Link></p>
    </div></section>
  );
}
