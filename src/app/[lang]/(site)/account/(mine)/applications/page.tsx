import { desc, eq, inArray, and, isNull } from 'drizzle-orm';
import Link from 'next/link';
import { startApplication } from '@/actions/applications';
import { categoryName, StatusTag } from '@/components/ApplicationParts';
import { openCategories } from '@/content/application-forms';
import { services } from '@/content/services';
import { db } from '@/db';
import { activities, applications } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { mayEdit, unsent } from '@/lib/applications';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { stamp } from '@/lib/stamp';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'طلبات الاعتماد' : 'Accreditation applications' });
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const me = await requireClient(lang);
  const list = await db().select().from(applications).where(eq(applications.organisationId, me.organisation.id)).orderBy(desc(applications.createdAt));
  const items = list.length ? await db().select().from(activities).where(and(inArray(activities.applicationId, list.map((a) => a.id)), isNull(activities.removedAt))) : [];
  const open = list.find((a) => unsent(a.status));
  const others = services.filter((s) => !openCategories.includes(s.slug));
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Accreditation applications', 'طلبات الاعتماد')}</h1>
      {one((await searchParams).done) === 'cancelled' && <p className="notice good" role="status">{say('The application was cancelled.', 'أُلغي الطلب.')}</p>}
      {list.map((a) => {
        const mine = items.filter((i) => i.applicationId === a.id);
        return (
          <article className="group" key={a.id}>
            <div className="stack"><h2><Link href={`/${lang}/account/applications/${a.id}`}>{say(`Application ${a.number}`, `الطلب ${a.number}`)}</Link></h2><p><StatusTag status={a.status} lang={lang} /></p><p className="muted">{say('Last change', 'آخر تغيير')}: {stamp(a.updatedAt, lang)}</p></div>
            <div>{mine.length ? <ul className="plain-list">{mine.slice(0, 6).map((i) => <li key={i.id}><b><bdi>{i.title}</bdi></b><br /><span className="muted">{categoryName(i.category, lang)}</span></li>)}{mine.length > 6 && <li className="muted">{say(`and ${mine.length - 6} more`, `وغيرها: ${mine.length - 6}`)}</li>}</ul> : <p>{say('No activities yet.', 'لا توجد أنشطة بعد.')}</p>}</div>
          </article>);
      })}
      <div className="split lean" style={{ marginTop: list.length ? '3rem' : 0 }}>
        <div className="stack">
          <h2 className="mid">{open ? say('You have an unsent application', 'لديك طلب لم يُرسل بعد') : say('Start an application', 'ابدأ طلباً')}</h2>
          <p>{open ? say('Add every activity you want to that one. You can start another after you send it.', 'أضف إليه كل الأنشطة التي تريدها. يمكنك بدء طلب آخر بعد إرساله.') : say('One application can hold several activities from different categories. Everything is saved as you go, in either language.', 'يتسع الطلب الواحد لعدة أنشطة من فئات مختلفة. ويُحفظ كل شيء أثناء الكتابة، بأي من اللغتين.')}</p>
          {open ? <p><Link className="btn" href={`/${lang}/account/applications/${open.id}`}>{say('Continue', 'متابعة الطلب')}</Link></p>
            : mayEdit(me.membership.role) ? <form action={startApplication.bind(null, lang)}><button className="btn">{say('Start an application', 'ابدأ طلباً')}</button></form>
            : <p className="muted">{say('Your access lets you read applications, not start them.', 'صلاحيتك تسمح بقراءة الطلبات، لا ببدئها.')}</p>}
        </div>
        <div className="frame"><div className="in stack">
          <h2 className="mid">{say('What you can apply for here', 'ما يمكنك التقديم عليه هنا')}</h2>
          <ul className="plain-list">{openCategories.map((c) => <li key={c}>{categoryName(c, lang)}</li>)}</ul>
          <p>{say('For the other categories, write to us and we will guide you:', 'للفئات الأخرى، راسلنا وسنرشدك:')} {others.map((s) => s.name[lang]).join(say('; ', '؛ '))}.</p>
          <p><Link href={`/${lang}/contact?type=quotation`}>{say('Request a quotation', 'اطلب عرض سعر')}</Link></p>
        </div></div>
      </div>
    </div></section>
  );
}
