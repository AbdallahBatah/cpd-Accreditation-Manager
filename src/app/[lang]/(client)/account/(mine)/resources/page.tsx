import { confirmRead } from '@/actions/resources';
import { ActionForm, Tick } from '@/components/ActionForm';
import { UploadNote } from '@/components/ProviderParts';
import { day } from '@/components/RecordResult';
import { aboutOf, FileForm, nameOf } from '@/components/ResourceParts';
import { sectionKeys, sectionText } from '@/content/resource-list';
import { requireClient } from '@/lib/access';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { providerOf } from '@/lib/providers';
import { mustDo, resourcesFor } from '@/lib/resources';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'النماذج والسياسات' : 'Templates and policies' });
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const { organisation, membership } = await requireClient(lang); const p = await providerOf(organisation.id); const list = p ? await resourcesFor(p) : []; const may = ['owner', 'editor'].includes(membership.role);
  const due = list.filter(mustDo), needed = list.filter((x) => x.r.required || (x.item && x.r.use !== 'read')), done = needed.length - due.length;
  return <section className="band sheet"><div className="wrap"><h1 className="acct-title">{say('Templates and policies', 'النماذج والسياسات')}</h1><p>{say('Read our policies, fill in the templates and send them back from here.', 'اقرأ سياساتنا، وعبّئ النماذج، ثم أعد إرسالها من هنا.')}</p><UploadNote result={one((await searchParams).upload)} lang={lang} />
    {needed.length > 0 && <div className="res-progress"><p><b>{due.length ? say(`${done} of ${needed.length} required items complete`, `اكتمل ${done} من ${needed.length} مطلوب`) : say('Everything required is complete', 'كل المطلوب مكتمل')}</b></p><progress max={needed.length} value={done} aria-label={say('Required items complete', 'المطلوب المكتمل')} /></div>}
    {!list.length && <p>{say('Nothing here yet. Templates appear once we send them or your accreditation starts.', 'لا يوجد شيء بعد. تظهر النماذج عندما نرسلها أو يبدأ اعتمادك.')}</p>}
    {sectionKeys.map((k) => { const rows = list.filter((x) => x.r.section === k); return rows.length > 0 && <div className="res-group" key={k}><h2 className="mid">{sectionText[k][lang]}</h2><ul className="res-list mine">{rows.map(({ r, item, returned }) => { const state = item?.state; const open = mustDo({ r, item }); return <li key={r.id} id={`r-${r.id}`}>
      <div><b><bdi>{nameOf(r, lang)}</bdi></b>{aboutOf(r, lang) && <p className="muted" dir="auto">{aboutOf(r, lang)}</p>}{state !== 'accepted' && item?.dueOn && <p>{say('Needed by ', 'مطلوب قبل ')}{day(item.dueOn, lang)}</p>}{item?.note && state !== 'accepted' && <p className="notice" dir="auto">{item.note}</p>}
        <p>{r.fileId && <a href={`/api/provider-files/${r.fileId}`}>{r.fileArId ? say('Download in English', 'تنزيل بالإنجليزية') : say('Download', 'تنزيل')}</a>}{r.fileId && r.fileArId && say(', ', '، ')}{r.fileArId && <a href={`/api/provider-files/${r.fileArId}`}>{say('Download in Arabic', 'تنزيل بالعربية')}</a>}</p></div>
      <div className="stack"><p><span className={`status ${state === 'accepted' ? 'active' : open ? 'suspended' : 'plainly'}`}>{state === 'accepted' ? (r.use === 'read' ? say('You confirmed reading it', 'أكدت قراءته') : say('Accepted', 'تم قبوله')) : state === 'returned' ? say('We are checking it', 'نراجعه الآن') : state === 'redo' ? say('Please correct and send again', 'صحّحه وأعد إرساله') : open ? say('Required', 'مطلوب') : say('Optional', 'اختياري')}</span></p>
        {returned?.id && <p className="muted">{say('You sent ', 'أرسلت ')}<a href={`/api/provider-files/${returned.id}`}><bdi>{returned.name}</bdi></a></p>}
        {may && state !== 'accepted' && (r.use === 'read' ? (r.required || item) && <ActionForm compact lang={lang} action={confirmRead.bind(null, lang, r.id)} submit={say('Confirm', 'تأكيد')} busy="…" className="btn line"><Tick name="read">{say('We have read this and will follow it.', 'قرأنا هذا المستند وسنلتزم به.')}</Tick></ActionForm> : <details className="add" open={state === 'redo'}><summary>{state === 'returned' ? say('Send another file', 'إرسال ملف آخر') : r.use === 'fill' ? say('Send the completed file', 'إرسال الملف بعد تعبئته') : say('Upload yours', 'رفع ملفك')}</summary><FileForm lang={lang} id={r.id} client submit={say('Send', 'إرسال')} /></details>)}</div></li>; })}</ul></div>; })}
  </div></section>;
}
