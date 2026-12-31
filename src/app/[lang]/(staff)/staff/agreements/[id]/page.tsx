import { eq } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cancelAgreement } from '@/actions/agreements';
import { ActionForm, Field } from '@/components/ActionForm';
import { AgreementView } from '@/components/AgreementView';
import { db } from '@/db';
import { agreements, providers } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { isId } from '@/lib/applications';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/agreements');
export default async function Page({ params, searchParams }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const { id } = await params; const say = words(lang); await requireStaff(lang, ['administration']); const [x] = isId(id) ? await db().select({ a: agreements, name: providers.name }).from(agreements).innerJoin(providers, eq(providers.id, agreements.providerId)).where(eq(agreements.id, id)) : []; if (!x) notFound();
  return <section className="band sheet"><div className="wrap"><p><Link href={`/${lang}/staff/agreements`}>{say('All agreements', 'كل الاتفاقيات')}</Link></p>{one((await searchParams).done) === 'sent' && <p className="notice good" role="status">{say(`Sent to ${x.name}.`, `أُرسلت إلى ${x.name}.`)}</p>}<AgreementView a={x.a} lang={lang} company={x.name}>{x.a.state === 'sent' && <div className="group"><h2>{say('Cancel it', 'إلغاء الاتفاقية')}</h2><ActionForm lang={lang} action={cancelAgreement.bind(null, lang, id)} submit={say('Cancel the agreement', 'إلغاء الاتفاقية')} busy="…" className="btn line"><Field name="reason" label={say('Reason', 'السبب')} maxLength={500} dir="auto" autoComplete="off" /></ActionForm></div>}</AgreementView></div></section>;
}
