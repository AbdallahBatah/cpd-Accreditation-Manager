import { and, count, desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { askToRenew } from '@/actions/renewal';
import { ActionForm } from '@/components/ActionForm';
import { StatusTag } from '@/components/ApplicationParts';
import { CopyLink } from '@/components/CopyLink';
import { Figures } from '@/components/Money';
import { ActiveTag, CompanyHead, PaymentTag, StageTag } from '@/components/ProviderParts';
import { day } from '@/components/RecordResult';
import { Rows } from '@/components/ui';
import { countryName } from '@/content/countries';
import { db } from '@/db';
import { applications, certificates, providerFiles, providers } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { statusText } from '@/lib/applications';
import { words } from '@/lib/form';
import { moneyOf } from '@/lib/money';
import { read, type PageParams } from '@/lib/page';
import { referralCode } from '@/lib/referrals';
import { site } from '@/lib/site';
import { issueBlock, providerOf, renewFrom, today } from '@/lib/providers';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'حسابي' : 'My account' });
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { user, organisation: o, membership } = await requireClient(lang);
  const [app] = await db().select().from(applications).where(eq(applications.organisationId, o.id)).orderBy(desc(applications.updatedAt)).limit(1);
  const current = app && app.status !== 'cancelled' ? app : null;
  const p = await providerOf(o.id); const accredited = p?.stage === 'accredited'; const block = p && issueBlock(p); const until = p?.accreditedUntil ?? '';
  const [unpaid] = p ? await db().select({ n: count() }).from(certificates).where(and(eq(certificates.providerId, p.id), eq(certificates.paid, false))) : [{ n: 0 }];
  const [logo] = p ? await db().select({ id: providerFiles.id }).from(providerFiles).where(and(eq(providerFiles.providerId, p.id), eq(providerFiles.kind, 'logo'), eq(providerFiles.approved, true))) : [];
  const bills = p && ['owner', 'finance'].includes(membership.role) ? await moneyOf(p.id) : null;
  const mayRefer = !!p?.active && !['suspended', 'rejected'].includes(p.stage); const code = p && mayRefer ? await referralCode(p) : '';
  const [sent] = p && mayRefer ? await db().select({ n: count() }).from(providers).where(eq(providers.referredBy, p.id)) : [{ n: 0 }];
  const daysLeft = until ? Math.round((Date.parse(until) - Date.parse(today())) / 86_400_000) : 0;
  // Before accreditation there is no fee on record, so "not paid" would be wrong.
  const billed = p && !['applied', 'rejected'].includes(p.stage);
  const facts: [string, React.ReactNode][] = p ? [
    [say('Account', 'الحساب'), <ActiveTag key="a" p={p} lang={lang} />],
    ...(billed ? [[say('Payment', 'الدفع'), <PaymentTag key="p" p={p} lang={lang} />] as [string, React.ReactNode]] : []),
    ...(unpaid.n ? [[say('Certificates not paid yet', 'شهادات لم تُدفع بعد'), String(unpaid.n)] as [string, React.ReactNode]] : []),
    ...(p.number ? [[say('Accreditation number', 'رقم الاعتماد'), <a key="n" href={`/${lang}/verify/${encodeURIComponent(p.number)}`} target="_blank"><bdi>{p.number}</bdi></a>] as [string, React.ReactNode]] : []),
    ...(p.accreditedOn ? [[say('Accredited from', 'معتمد من'), day(p.accreditedOn, lang)] as [string, React.ReactNode]] : []),
    ...(until ? [[say('Expires on', 'ينتهي في'), <>{day(until, lang)}{daysLeft >= 0 && <span className="muted"> {say(`(${daysLeft} days left)`, `(الأيام المتبقية: ${daysLeft})`)}</span>}</>] as [string, React.ReactNode], [say('Renewal opens on', 'يبدأ التجديد في'), day(renewFrom(until), lang)] as [string, React.ReactNode]] : []),
  ] : [];
  return (
    <section className="band sheet"><div className="wrap">
      {p ? <CompanyHead p={p} lang={lang} logo={logo?.id} title={say(`Welcome, ${user.name}`, `مرحباً ${user.name}`)} /> : <h1 className="acct-title">{say(`Welcome, ${user.name}`, `مرحباً ${user.name}`)}</h1>}
      {bills && bills.balances.length > 0 && <div className="block"><div className="title-line"><h2>{say('Your payments', 'مدفوعاتك')}</h2><Link href={`/${lang}/account/billing`}>{say('Invoices and payments', 'الفواتير والدفعات')}</Link></div><Figures lang={lang} list={bills.balances} /></div>}
      <div className="split lean">
        <div className="stack">
          <h2 className="mid">{say('Accreditation and account', 'الاعتماد والحساب')}</h2>
          <p className="tags plain">{p && p.stage !== 'applied' ? <StageTag p={p} lang={lang} /> : <span className="status plainly">{say('No active accreditation', 'لا يوجد اعتماد سارٍ')}</span>}</p>
          {p && <Rows tight rows={facts} />}
          {accredited && until && today() >= renewFrom(until) && <div className={`notice ${until < today() ? 'bad' : ''}`}><p>{until < today() ? say('Your accreditation has ended. Ask us to renew it.', 'انتهى اعتمادك. اطلب منا تجديده.') : say('You can renew now.', 'يمكنك التجديد الآن.')}</p>{membership.role !== 'reader' && <ActionForm compact action={askToRenew.bind(null, lang)} submit={say('Ask to renew', 'اطلب التجديد')} busy="…" className="btn line" />}</div>}
          {accredited ? block ? (until && until < today() ? null : <p className="notice bad">{block[lang]}</p>) : <p><Link className="btn" href={`/${lang}/account/certificates`}>{say('Courses and certificates', 'الدورات والشهادات')}</Link></p>
            : block && (!p.active || p.stage === 'suspended') ? <p className="notice bad">{block[lang]}</p> : <p>{say('Your email is confirmed and your account is open. That is separate from accreditation, which needs an application and an independent decision.', 'بريدك مؤكد وحسابك مفتوح. وهذا منفصل عن الاعتماد الذي يحتاج إلى طلب وقرار مستقل.')}</p>}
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
      {code && <div className="group" id="referral" style={{ marginTop: '3.5rem' }}><div className="stack"><h2>{say('Your referral code', 'كود الإحالة الخاص بك')}</h2><p className="muted">{say('Give it to others who want their training accredited. We then know that you sent them.', 'أعطه لمن يريد اعتماد تدريبه، فنعرف أنك من أرسله إلينا.')}</p></div><div className="stack">
        <p className="mid"><b><bdi>{code}</bdi></b></p><CopyLink lang={lang} url={`${site.url}/${lang}/account/register?ref=${code}`} message={say('Get your training accredited by International CPD:', 'اعتمد تدريبك لدى International CPD:')} />
        <p>{say(`Companies that joined with your code: ${sent.n}`, `شركات انضمت بكودك: ${sent.n}`)}</p></div></div>}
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
