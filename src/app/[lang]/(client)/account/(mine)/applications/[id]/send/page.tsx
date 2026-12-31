import Link from 'next/link';
import { redirect } from 'next/navigation';
import { sendApplication } from '@/actions/applications';
import { ActionForm, Tick } from '@/components/ActionForm';
import { ActivityAnswers, categoryName } from '@/components/ApplicationParts';
import { declaration } from '@/content/application-forms';
import { clientApplication, maySend, progress } from '@/lib/applications';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';

type P = PageParams<{ id: string }>;
export const generateMetadata = async ({ params }: P) => ({ title: (await read(params)).ar ? 'مراجعة الطلب وإرساله' : 'Review and send' });
export default async function Page({ params }: P) {
  const { lang } = await read(params); const say = words(lang); const { id } = await params;
  const { me, application: a, activities, files } = await clientApplication(lang, id);
  if (!maySend(me.membership.role) || (a.status !== 'ready' && a.status !== 'needs_items')) redirect(`/${lang}/account/applications/${id}`);
  return (
    <section className="band sheet"><div className="wrap">
      <p className="back"><Link href={`/${lang}/account/applications/${id}`}>{say(`Application ${a.number}`, `الطلب ${a.number}`)}</Link></p>
      <h1>{say('Review and send', 'راجع وأرسل')}</h1>
      <p className="lead">{say('This is what we will receive. After you send it, you can only change it if we ask you for something.', 'هذا ما سنستلمه. بعد الإرسال لا يمكنك التعديل إلا إذا طلبنا منك شيئاً.')}</p>
      {activities.map((x) => <details className="block review" key={x.id} open={activities.length < 3}><summary><b><bdi>{x.title}</bdi></b> <span className="muted">{categoryName(x.category, lang)}</span></summary>
        <p style={{ marginBlock: '0.8rem' }}><Link href={`/${lang}/account/applications/${id}/activities/${x.id}`}>{say('Change this activity', 'عدّل هذا النشاط')}<span className="sr"> <bdi>{x.title}</bdi></span></Link></p>
        <ActivityAnswers activity={x} form={progress(x, files).form} files={files} lang={lang} /></details>)}
      <div className="block frame"><div className="in"><h2 style={{ marginBottom: '1rem' }}>{say('Your statement', 'إقرارك')}</h2>
        <ActionForm action={sendApplication.bind(null, lang, id)} submit={say('Send the application', 'أرسل الطلب')} busy={say('Sending…', 'جارٍ الإرسال…')}><div className="agree"><Tick name="declaration">{declaration.text[lang]}</Tick></div></ActionForm>
      </div></div>
    </div></section>
  );
}
