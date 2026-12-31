import { randomUUID } from 'node:crypto';
import { asc, eq, inArray } from 'drizzle-orm';
import Link from 'next/link';
import { issueAsStaff } from '@/actions/certificates';
import { IssueForm } from '@/components/IssueForm';
import { db } from '@/db';
import { accreditationRecords as r, providers } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { signaturesOf } from '@/lib/certificate-extras';
import { designChoices } from '@/lib/designs';
import { words } from '@/lib/form';
import { mailReady } from '@/lib/mail';
import { one, read, type PageParams } from '@/lib/page';
import { today } from '@/lib/providers';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'إصدار شهادات' : 'Issue certificates' });
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); await requireFull(lang);
  const list = await db().select({ r, p: providers.name }).from(r).innerJoin(providers, eq(providers.id, r.providerId)).where(inArray(r.status, ['active', 'expired'])).orderBy(asc(providers.name), asc(r.title));
  return (
    <section className="band sheet"><div className="wrap">
      <p><Link href={`/${lang}/staff/certificates`}>{say('All certificates', 'كل الشهادات')}</Link></p>
      <h1 className="acct-title">{say('Issue certificates', 'إصدار شهادات')}</h1>
      <div className="narrow-form"><p style={{ marginBottom: '1.6rem' }}>{say('You can issue for any course, even when its provider cannot issue at the moment.', 'يمكنك الإصدار لأي دورة، حتى لو كان مزوّدها لا يستطيع الإصدار حالياً.')}</p>
        {list.length ? <IssueForm lang={lang} action={issueAsStaff.bind(null, lang)} courses={list.map(({ r: c, p }) => ({ id: c.id, label: `${p}: ${c.title}`, providerId: c.providerId, hours: c.cpdHours ? String(Number(c.cpdHours)) : null }))} chosen={one((await searchParams).course)} day={today()} formKey={randomUUID()} pens={await signaturesOf([...new Set(list.map(({ r: c }) => c.providerId))])} signaturesAt={`/${lang}/staff/providers/{id}`} designs={await designChoices(lang, [...new Set(list.map(({ r: c }) => c.providerId))])} mail={mailReady()} /> : <p>{say('Add an accredited course first. ', 'أضف دورة معتمدة أولاً. ')}<Link href={`/${lang}/staff/courses#add`}>{say('Go to courses', 'انتقل إلى الدورات')}</Link></p>}</div>
    </div></section>
  );
}
