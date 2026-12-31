import { and, eq } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { declineAgreement, signAgreement } from '@/actions/agreements';
import { ActionForm, AreaField, Field, Tick } from '@/components/ActionForm';
import { AgreementView } from '@/components/AgreementView';
import { SignPad } from '@/components/SignPad';
import { db } from '@/db';
import { agreements } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { isId } from '@/lib/applications';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { providerOf } from '@/lib/providers';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'اتفاقية' : 'Agreement' });
export default async function Page({ params }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const { id } = await params; const say = words(lang); const { organisation, membership, user } = await requireClient(lang); const p = await providerOf(organisation.id); const [a] = p && isId(id) ? await db().select().from(agreements).where(and(eq(agreements.id, id), eq(agreements.providerId, p.id))) : []; if (!p || !a) notFound();
  return <section className="band sheet"><div className="wrap"><p><Link href={`/${lang}/account/agreements`}>{say('All agreements', 'كل الاتفاقيات')}</Link></p><AgreementView a={a} lang={lang} company={p.name}>{a.state === 'sent' && (membership.role === 'owner' ? <><div className="group" id="sign"><div className="stack"><h2>{say('Sign', 'التوقيع')}</h2><p className="muted">{say('We keep your name, position, account, the time and the exact text with your signature.', 'نحفظ مع توقيعك اسمك ومنصبك وحسابك والوقت والنص كما هو.')}</p></div>
    <ActionForm lang={lang} action={signAgreement.bind(null, lang, id)} submit={say('Sign the agreement', 'توقيع الاتفاقية')} busy="…"><input type="hidden" name="fingerprint" value={a.fingerprint} /><div className="pair"><Field name="name" label={say('Your full name', 'اسمك الكامل')} defaultValue={user.name} maxLength={120} dir="auto" /><Field name="role" label={say('Your position', 'منصبك')} maxLength={120} dir="auto" autoComplete="organization-title" /></div><SignPad name="signature" label={say('Draw your signature (optional)', 'ارسم توقيعك (اختياري)')} clear={say('Clear the drawing', 'مسح الرسم')} /><Tick name="agree">{say('I have read this agreement, I may sign for this company, and I agree that this is my signature.', 'قرأت هذه الاتفاقية، ويحق لي التوقيع عن هذه الشركة، وأوافق على أن هذا توقيعي.')}</Tick><div className="gap" /></ActionForm></div>
    <div className="group"><h2>{say('Decline', 'الرفض')}</h2><details className="sure"><summary>{say('I do not want to sign', 'لا أريد التوقيع')}</summary><ActionForm lang={lang} action={declineAgreement.bind(null, lang, id)} submit={say('Decline the agreement', 'رفض الاتفاقية')} busy="…" className="btn line"><AreaField name="reason" label={say('Why?', 'السبب')} rows={3} maxLength={1000} /></ActionForm></details></div></> : <p className="notice">{say('Only the account owner can sign this agreement.', 'التوقيع على هذه الاتفاقية لمالك الحساب فقط.')}</p>)}</AgreementView></div></section>;
}
