import { randomUUID } from 'node:crypto';
import { asc, desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { issueAsProvider } from '@/actions/certificates';
import { IssueForm } from '@/components/IssueForm';
import { db } from '@/db';
import { accreditationRecords, certificates } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { signaturesOf } from '@/lib/certificate-extras';
import { designChoices } from '@/lib/designs';
import { words } from '@/lib/form';
import { mailReady } from '@/lib/mail';
import { one, read, type PageParams } from '@/lib/page';
import { issueBlock, providerOf, today } from '@/lib/providers';
import { currentStatus } from '@/lib/records';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'إصدار شهادات' : 'Issue certificates' });
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { organisation, membership } = await requireClient(lang); const p = await providerOf(organisation.id); const back = `/${lang}/account/certificates`;
  if (!p || issueBlock(p) || !['owner', 'editor'].includes(membership.role)) redirect(back);
  const courses = (await db().select().from(accreditationRecords).where(eq(accreditationRecords.providerId, p.id)).orderBy(asc(accreditationRecords.title))).filter((c) => currentStatus(c.status, c.expiresOn) === 'active');
  if (!courses.length) redirect(back);
  const [before] = await db().select({ extras: certificates.extras }).from(certificates).where(eq(certificates.providerId, p.id)).orderBy(desc(certificates.createdAt)).limit(1); const pens = await signaturesOf([p.id]);
  return (
    <section className="band sheet"><div className="wrap">
      <p><Link href={back}>{say('Courses and certificates', 'الدورات والشهادات')}</Link></p>
      <h1 className="acct-title">{say('Issue certificates', 'إصدار شهادات')}</h1>
      <div className="narrow-form"><p style={{ marginBottom: '1.6rem' }}>{say('Only for people who completed the course. Each certificate gets its own number and QR code, and anyone can check it on our site.', 'للأشخاص الذين أكملوا الدورة فقط. لكل شهادة رقم ورمز QR خاص بها، ويمكن لأي شخص التحقق منها في موقعنا.')}</p>
        <IssueForm lang={lang} action={issueAsProvider.bind(null, lang)} courses={courses.map((c) => ({ id: c.id, label: c.title, providerId: p.id, hours: c.cpdHours ? String(Number(c.cpdHours)) : null }))} chosen={one((await searchParams).course)} day={today()} formKey={randomUUID()} pens={pens} last={before?.extras && { ...before.extras, trainers: undefined }} signaturesAt={`/${lang}/account/library#signatures`} designs={await designChoices(lang, [p.id])} design={p.template} mail={mailReady()} /></div>
    </div></section>
  );
}
