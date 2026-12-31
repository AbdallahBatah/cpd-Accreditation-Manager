import { and, avg, count, desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { askToRenew } from '@/actions/renewal';
import { ActionForm } from '@/components/ActionForm';
import { StatusTag } from '@/components/ApplicationParts';
import { CopyLink } from '@/components/CopyLink';
import { CourseTable, Numbers } from '@/components/Account';
import { Amount, Figures, InvoiceTable } from '@/components/Money';
import { ActiveTag, CompanyHead, PaymentTag, StageTag } from '@/components/ProviderParts';
import { day } from '@/components/RecordResult';
import { Rows } from '@/components/ui';
import { countryName } from '@/content/countries';
import { db } from '@/db';
import { accreditationRecords, agreements, applications, certificates, conversations, providerFiles, providers, surveys } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { statusText } from '@/lib/applications';
import { planFacts } from '@/lib/charging';
import { words } from '@/lib/form';
import { moneyOf } from '@/lib/money';
import { read, type PageParams } from '@/lib/page';
import { referralCode } from '@/lib/referrals';
import { mustDo, resourcesFor } from '@/lib/resources';
import { currentStatus } from '@/lib/records';
import { cardReady } from '@/lib/stripe';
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
  const must = p ? (await resourcesFor(p)).filter(mustDo).length : 0;
  const [toSign] = p ? await db().select({ n: count() }).from(agreements).where(and(eq(agreements.providerId, p.id), eq(agreements.state, 'sent'))) : [{ n: 0 }];
  const [talk] = p ? await db().select({ unread: conversations.clientUnread }).from(conversations).where(eq(conversations.providerId, p.id)) : [];
  // Only totals. The company never sees which learner gave which stars.
  const [stars] = p ? await db().select({ n: count(), company: avg(surveys.company), trainer: avg(surveys.trainer) }).from(surveys).where(eq(surveys.providerId, p.id)) : [];
  const courses = p ? await db().select().from(accreditationRecords).where(eq(accreditationRecords.providerId, p.id)).orderBy(desc(accreditationRecords.expiresOn)) : []; const live = courses.filter((c) => currentStatus(c.status, c.expiresOn) === 'active');
  const perCourse = p ? await db().select({ id: certificates.recordId, n: count() }).from(certificates).where(eq(certificates.providerId, p.id)).groupBy(certificates.recordId) : []; const made = perCourse.reduce((n, x) => n + x.n, 0); const may = !!p && !block && ['owner', 'editor'].includes(membership.role);
  const waiting: [string, string, string][] = [
    ...(toSign.n ? [['agreements', say(`Agreements to sign: ${toSign.n}`, `اتفاقيات بانتظار توقيعك: ${toSign.n}`), 'a'] as [string, string, string]] : []), ...(must ? [['resources', say(`Documents to read or fill in: ${must}`, `مستندات مطلوب قراءتها أو تعبئتها: ${must}`), 'r'] as [string, string, string]] : []), ...(talk?.unread ? [['messages', say('You have a new message', 'لديك رسالة جديدة'), 'm'] as [string, string, string]] : []),
  ];
  const plan = p && accredited ? await planFacts(p, lang) : [];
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
      {waiting.length > 0 && <div className="notice"><p><b>{say('Waiting for you', 'بانتظارك')}</b></p><ul className="plain-list">{waiting.map(([to, text, k]) => <li key={k}><Link href={`/${lang}/account/${to}`}>{text}</Link></li>)}</ul></div>}
      {p && accredited && <Numbers items={[
        { text: say('Active courses', 'الدورات السارية'), n: live.length, note: live.length < courses.length && say(`${courses.length} in all`, `من ${courses.length}`), href: `/${lang}/account/certificates` }, { text: say('Certificates issued', 'الشهادات الصادرة'), n: made, href: `/${lang}/account/certificates` },
        ...(bills?.balances ?? []).flatMap((b) => [{ text: say('Paid', 'المدفوع'), n: <Amount p={b.paid} currency={b.currency} lang={lang} />, href: `/${lang}/account/billing#payments` }, { text: b.owed < 0 ? say('In credit', 'رصيد زائد لك') : say('Left to pay', 'المتبقي عليك'), n: <Amount p={Math.abs(b.owed)} currency={b.currency} lang={lang} />, note: b.late > 0 && <>{say('Overdue: ', 'متأخر: ')}<Amount p={b.late} currency={b.currency} lang={lang} /></>, href: `/${lang}/account/billing#statement`, bad: b.owed > 0 }]),
      ]} />}
      {p && !accredited && bills && bills.balances.length > 0 && <Figures lang={lang} list={bills.balances} />}
      {p && accredited && <p className="actions">{may && live.length > 0 && <Link className="btn" href={`/${lang}/account/certificates/issue`}>{say('Issue certificates', 'إصدار شهادات')}</Link>}{bills && <Link className="btn line" href={`/${lang}/account/billing#statement`}>{say('Statement of account', 'كشف الحساب')}</Link>}<Link className="btn line" href={`/${lang}/account/library`}>{say('Your files', 'ملفاتك')}</Link><Link className="btn line" href={`/${lang}/account/messages`}>{say('Write to us', 'راسلنا')}</Link></p>}
      {courses.length > 0 && <div className="block"><div className="title-line"><h2>{say('Your courses', 'دوراتك')}</h2><Link href={`/${lang}/account/certificates`}>{say('See all', 'عرض الكل')}</Link></div><CourseTable lang={lang} rows={courses.slice(0, 5)} counts={new Map(perCourse.map((x) => [x.id, x.n]))} issue={(c) => (may && currentStatus(c.status, c.expiresOn) === 'active' ? `/${lang}/account/certificates/issue?course=${c.id}` : null)} /></div>}
      {bills && bills.invoices.length > 0 && <div className="block"><div className="title-line"><h2>{say('Latest invoices', 'آخر الفواتير')}</h2><Link href={`/${lang}/account/billing`}>{say('Invoices and payments', 'الفواتير والدفعات')}</Link></div><InvoiceTable lang={lang} rows={bills.invoices.slice(0, 3)} got={bills.payments} card={cardReady()} /></div>}
      <div className="split lean" style={{ marginTop: '3rem' }}>
        <div className="stack">
          <h2 className="mid">{say('Accreditation and account', 'الاعتماد والحساب')}</h2>
          <p className="tags plain">{p && p.stage !== 'applied' ? <StageTag p={p} lang={lang} /> : <span className="status plainly">{say('No active accreditation', 'لا يوجد اعتماد سارٍ')}</span>}</p>
          {p && <Rows tight rows={[...facts, ...plan]} />}
          {accredited && until && today() >= renewFrom(until) && <div className={`notice ${until < today() ? 'bad' : ''}`}><p>{until < today() ? say('Your accreditation has ended. Ask us to renew it.', 'انتهى اعتمادك. اطلب منا تجديده.') : say('You can renew now.', 'يمكنك التجديد الآن.')}</p>{membership.role !== 'reader' && <ActionForm compact action={askToRenew.bind(null, lang)} submit={say('Ask to renew', 'اطلب التجديد')} busy="…" className="btn line" />}</div>}
          {accredited ? block ? (until && until < today() ? null : <p className="notice bad">{block[lang]}</p>) : null
            : block && (!p.active || p.stage === 'suspended') ? <p className="notice bad">{block[lang]}</p> : <p>{say('Your email is confirmed and your account is open. That is separate from accreditation, which needs an application and an independent decision.', 'بريدك مؤكد وحسابك مفتوح. وهذا منفصل عن الاعتماد الذي يحتاج إلى طلب وقرار مستقل.')}</p>}
        </div>
        <div className="frame"><div className="in stack">
          {current ? <>
            <div className="title-line"><h2 className="mid">{say(`Application ${current.number}`, `الطلب ${current.number}`)}</h2><StatusTag status={current.status} lang={lang} /></div>
            <p>{statusText[current.status].client[lang]}</p>
            <div className="actions"><Link className="btn" href={`/${lang}/account/applications/${current.id}`}>{say('Open the application', 'افتح الطلب')}</Link></div>
          </> : accredited ? <>
            <h2 className="mid">{say('Another course?', 'دورة أخرى؟')}</h2>
            <p>{say('Send us its details. We answer you, and once it is active you can issue its certificates.', 'أرسل لنا بياناتها فنرد عليك، وبعد تفعيلها تصدر شهاداتها.')}</p>
            <div className="actions"><Link className="btn" href={`/${lang}/account/course-requests`}>{say('Request a course', 'اطلب دورة')}</Link></div>
          </> : <>
            <h2 className="mid">{say('Next: start your application', 'الخطوة التالية: ابدأ طلبك')}</h2>
            <p>{say('Add your activities, fill in their details and upload your evidence. Everything is saved as you go.', 'أضف أنشطتك واملأ بياناتها وارفع أدلتك. ويُحفظ كل شيء أثناء العمل.')}</p>
            <div className="actions"><Link className="btn" href={`/${lang}/account/applications`}>{say('Start an application', 'ابدأ طلباً')}</Link><Link className="btn line" href={`/${lang}/readiness`}>{say('Open the evidence checklist', 'افتح قائمة الأدلة')}</Link></div>
          </>}
        </div></div>
      </div>
      {!!stars && stars.n >= 3 && <div className="block"><h2>{say('Learner ratings', 'تقييمات المتدربين')}</h2><Rows tight rows={[[say('Company', 'الشركة'), say(`${Number(stars.company).toFixed(1)} of 5`, `${Number(stars.company).toFixed(1)} من 5`)], ...(stars.trainer ? [[say('Trainers', 'المدربون'), say(`${Number(stars.trainer).toFixed(1)} of 5`, `${Number(stars.trainer).toFixed(1)} من 5`)] as [string, string]] : []), [say('Answers', 'عدد الردود'), String(stars.n)]]} /></div>}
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
