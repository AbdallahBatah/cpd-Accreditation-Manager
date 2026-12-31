import { asc, desc, eq } from 'drizzle-orm';
import { decideDesign } from '@/actions/designs';
import { ActionForm } from '@/components/ActionForm';
import { DesignForm } from '@/components/DesignForm';
import { readyDesigns } from '@/content/designs';
import { db } from '@/db';
import { designs, providers } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/designs');
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang); await requireFull(lang);
  const [list, all] = await Promise.all([db().select({ id: designs.id, name: designs.name, state: designs.state, provider: providers.name }).from(designs).leftJoin(providers, eq(providers.id, designs.providerId)).orderBy(desc(designs.createdAt)), db().select({ id: providers.id, name: providers.name }).from(providers).orderBy(asc(providers.name))]);
  const states = { waiting: say('Waiting for approval', 'بانتظار الموافقة'), approved: say('In use', 'قيد الاستخدام'), off: say('Turned off', 'متوقف') };
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Certificate designs', 'تصاميم الشهادات')}</h1>
      <p>{say('Providers choose a design each time they issue certificates.', 'يختار المزوّد التصميم في كل مرة يصدر فيها شهادات.')}</p>
      <div className="block"><h2>{say('Ready designs', 'التصاميم الجاهزة')}</h2><ul className="gallery">{readyDesigns.map((d) => <li key={d.key}><a href={`/api/designs/${d.key}`} target="_blank">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/templates/${d.key}.webp`} alt="" width={420} height={297} loading="lazy" />{d.name[lang]}</a></li>)}</ul></div>
      <div className="block"><h2>{say('Uploaded designs', 'التصاميم المرفوعة')}</h2>{list.length ? <ul className="plain-list">{list.map((d) => <li key={d.id}><b><bdi>{d.name}</bdi></b> <span className={`status ${d.state === 'approved' ? 'active' : d.state === 'waiting' ? 'plainly' : ''}`}>{states[d.state]}</span><br /><span className="muted">{d.provider ? <bdi>{d.provider}</bdi> : say('Every provider', 'كل المزوّدين')}</span><br /><span className="cell-links row"><a href={`/api/designs/${d.id}`} target="_blank">{say('Preview', 'معاينة')}</a>
        {d.state !== 'approved' && <ActionForm compact lang={lang} action={decideDesign.bind(null, lang, d.id)} submit={say('Approve', 'موافقة')} busy="…" className="link-btn"><input type="hidden" name="do" value="approve" /></ActionForm>}{d.state !== 'off' && <ActionForm compact lang={lang} action={decideDesign.bind(null, lang, d.id)} submit={d.state === 'waiting' ? say('Refuse', 'رفض') : say('Turn off', 'إيقاف')} busy="…" className="link-btn"><input type="hidden" name="do" value="off" /></ActionForm>}</span></li>)}</ul> : <p>{say('None yet.', 'لا يوجد بعد.')}</p>}</div>
      <div className="group" id="add"><h2>{say('Upload a design', 'رفع تصميم')}</h2><DesignForm lang={lang} as="staff" providers={all.map((p) => [p.id, p.name])} /></div>
    </div></section>
  );
}
