import { Chat } from '@/components/Chat';
import { requireClient } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { providerOf } from '@/lib/providers';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'الرسائل' : 'Messages' });
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const { organisation, membership } = await requireClient(lang); const p = await providerOf(organisation.id);
  return <section className="band sheet"><div className="wrap narrow-form"><h1 className="acct-title">{say('Messages with International CPD', 'الرسائل مع International CPD')}</h1><p className="muted">{say('Everyone in your account sees this conversation. We email you when we reply.', 'يرى هذه المحادثة كل من يدخل حسابكم. ونرسل إليك بريداً عندما نرد.')}</p>
    {p ? <Chat lang={lang} providerId={p.id} staff={false} name="International CPD" may={membership.role !== 'reader'} /> : <p>{say('Messages open once your account is ready.', 'تُفتح الرسائل عندما يصبح حسابك جاهزاً.')}</p>}</div></section>;
}
