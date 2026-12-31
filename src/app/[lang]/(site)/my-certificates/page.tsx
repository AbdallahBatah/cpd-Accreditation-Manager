import { and, desc, eq } from 'drizzle-orm';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { addMine, askForLink, closeMine, openMine } from '@/actions/learners';
import { ActionForm, Field } from '@/components/ActionForm';
import { ExportLinks } from '@/components/ExportLinks';
import { LinkedInButton } from '@/components/LearnerParts';
import { day } from '@/components/RecordResult';
import { db } from '@/db';
import { certificates } from '@/db/schema';
import { words } from '@/lib/form';
import { certificateKey, LEARNER_COOKIE, readPass } from '@/lib/learners';
import { one, read, type PageParams } from '@/lib/page';

export const dynamic = 'force-dynamic';
export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'شهاداتي وساعات CPD' : 'My certificates and CPD hours', referrer: 'no-referrer' as const });
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const s = await searchParams; const link = one(s.pass);
  const waiting = link ? readPass('link', link) : null; const email = readPass('visit', (await cookies()).get(LEARNER_COOKIE)?.value);
  const rows = email && !link ? await db().select().from(certificates).where(and(eq(certificates.learnerEmail, email), eq(certificates.status, 'issued'))).orderBy(desc(certificates.completedOn)) : [];
  const hours = rows.reduce((n, r) => n + Number(r.hours ?? 0), 0); const year = new Date().getUTCFullYear(); const recent = rows.filter((r) => r.completedOn.startsWith(String(year))).reduce((n, r) => n + Number(r.hours ?? 0), 0);
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('My certificates and CPD hours', 'شهاداتي وساعات CPD')}</h1>
      {link ? waiting ? <div className="narrow-form"><p>{say('You are opening the certificates issued to ', 'أنت تفتح الشهادات الصادرة إلى ')}<bdi>{waiting}</bdi>.</p><form action={openMine.bind(null, lang, link)}><button className="btn">{say('See my certificates', 'اعرض شهاداتي')}</button></form></div>
        : <div className="narrow-form"><p className="notice bad">{say('This link has expired. Ask for a new one.', 'انتهت صلاحية هذا الرابط. اطلب رابطاً جديداً.')}</p><p><Link className="btn" href={`/${lang}/my-certificates`}>{say('Ask for a new link', 'اطلب رابطاً جديداً')}</Link></p></div>
      : email ? <>
        <div className="title-line"><p><bdi>{email}</bdi></p><form action={closeMine.bind(null, lang)}><button className="link-btn">{say('Close on this device', 'إغلاق على هذا الجهاز')}</button></form></div>
        <dl className="figures">{[[say('Certificates', 'الشهادات'), rows.length], [say('CPD hours in total', 'مجموع ساعات CPD'), hours], [say(`CPD hours in ${year}`, `ساعات CPD في ${year}`), recent], [say('Training companies', 'شركات التدريب'), new Set(rows.map((r) => r.providerId)).size]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <ExportLinks lang={lang} list="learner" />
        {rows.length ? <ul className="plain-list mine">{rows.map((c) => <li key={c.id}><div><b><bdi>{c.title}</bdi></b><br /><span className="muted"><bdi>{c.provider}</bdi>. {c.startedOn && c.startedOn !== c.completedOn ? <>{day(c.startedOn, lang)}{say(" to ", " إلى ")}</> : null}{day(c.completedOn, lang)}{c.hours && <>. {say(`${Number(c.hours)} CPD hours`, `ساعات CPD: ${Number(c.hours)}`)}</>}</span></div><div className="cell-links row"><a href={`/api/learner-certificate/${c.number}`} download>{say('Download PDF', 'تنزيل PDF')}</a><LinkedInButton c={c} lang={lang} className="" /><Link href={`/${lang}/certificate/${c.number}/${certificateKey(c.number)}`}>{say('Open and rate', 'فتح وتقييم')}</Link><Link href={`/${lang}/verify/${c.number}`}>{say('Verify', 'التحقق')}</Link></div></li>)}</ul> : <p>{say('No current certificates for this address.', 'لا توجد شهادات سارية لهذا البريد.')}</p>}
        <div className="group"><div className="stack"><h2>{say('Add another certificate', 'إضافة شهادة أخرى')}</h2><p className="muted">{say('For a certificate issued without your email address.', 'لشهادة صدرت من دون بريدك.')}</p></div><ActionForm lang={lang} action={addMine.bind(null, lang)} submit={say('Add it', 'إضافة')} busy="…" className="btn line" resetOnOk><div className="pair"><Field name="number" label={say('Certificate number', 'رقم الشهادة')} placeholder="CERT-…" maxLength={40} dir="ltr" autoComplete="off" /><Field name="name" label={say('Name as printed', 'الاسم كما هو مطبوع')} maxLength={100} dir="auto" autoComplete="off" /></div></ActionForm></div>
      </> : <div className="narrow-form"><p className="lead">{say('See every certificate issued to your email address, add up your CPD hours and download your record.', 'اعرض كل الشهادات الصادرة لبريدك، واجمع ساعات CPD، ونزّل سجلك.')}</p>
        <ActionForm lang={lang} action={askForLink.bind(null, lang)} submit={say('Send me the link', 'أرسلوا لي الرابط')} busy="…"><Field name="email" type="email" label={say('The email address your training provider used', 'البريد الذي سجّله مزوّد التدريب')} maxLength={200} dir="ltr" autoComplete="email" /></ActionForm>
        <p>{say('To check one certificate, you only need its number. ', 'للتحقق من شهادة واحدة يكفي رقمها. ')}<Link href={`/${lang}/verify`}>{say('Verify a certificate', 'التحقق من شهادة')}</Link></p></div>}
    </div></section>
  );
}
