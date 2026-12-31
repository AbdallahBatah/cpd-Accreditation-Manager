import { desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { db } from '@/db';
import { agreements } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { agreementText } from '@/lib/agreements';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { providerOf } from '@/lib/providers';
import { stamp } from '@/lib/stamp';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'الاتفاقيات' : 'Agreements' });
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const { organisation } = await requireClient(lang); const p = await providerOf(organisation.id); const rows = p ? await db().select().from(agreements).where(eq(agreements.providerId, p.id)).orderBy(desc(agreements.sentAt)) : [];
  return <section className="band sheet"><div className="wrap"><h1 className="acct-title">{say('Agreements', 'الاتفاقيات')}</h1>{rows.length ? <ul className="plain-list">{rows.map((a) => <li key={a.id}><b><Link href={`/${lang}/account/agreements/${a.id}`}><bdi>{a.title}</bdi></Link></b> <span className={`status ${a.state === 'signed' ? 'active' : a.state === 'sent' ? 'suspended' : ''}`}>{agreementText[a.state][lang]}</span><p className="muted"><bdi>{a.number}</bdi>. {stamp(a.sentAt, lang)}</p></li>)}</ul> : <p>{say('Nothing here yet. Agreements we send you appear on this page.', 'لا يوجد شيء بعد. تظهر هنا الاتفاقيات التي نرسلها إليك.')}</p>}</div></section>;
}
