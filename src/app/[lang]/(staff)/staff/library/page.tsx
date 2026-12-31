import { asc, count, eq } from 'drizzle-orm';
import Link from 'next/link';
import { addSuggested, showSection } from '@/actions/resources';
import { ActionForm, SelectField } from '@/components/ActionForm';
import { ExportLinks } from '@/components/ExportLinks';
import { Filters } from '@/components/Filters';
import { UploadNote } from '@/components/ProviderParts';
import { aboutOf, FileForm, nameOf, ResourceForm } from '@/components/ResourceParts';
import { audienceKeys, audienceText, sectionKeys, sectionText, useKeys, useText } from '@/content/resource-list';
import { db } from '@/db';
import { resourceItems, resources } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { adoptOldFiles, resourceFilter } from '@/lib/resources';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/library');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); await requireFull(lang); await adoptOldFiles(); const s = await searchParams; const { f, where } = resourceFilter(s); const path = `/${lang}/staff/library`; const matched = one(s.matched), added = one(s.new);
  const [rows, sums, waiting] = await Promise.all([db().select().from(resources).where(where).orderBy(asc(resources.createdAt), asc(resources.id)), db().select({ section: resources.section, n: count() }).from(resources).groupBy(resources.section), db().select({ id: resourceItems.resourceId, n: count() }).from(resourceItems).where(eq(resourceItems.state, 'returned')).groupBy(resourceItems.resourceId)]);
  const all = sums.reduce((n, x) => n + x.n, 0), back = waiting.reduce((n, x) => n + x.n, 0);
  return <section className="band sheet"><div className="wrap">
    <div className="title-line"><h1 className="acct-title">{say('Resources and templates', 'الموارد والقوالب')}</h1><Link className="btn line" href={`${path}/returned`}>{back ? say(`Returned by providers: ${back} to check`, `المُعاد من المزوّدين: ${back} للمراجعة`) : say('Returned by providers', 'المُعاد من المزوّدين')}</Link></div>
    <p>{say('Policies for providers to read, templates for them to fill in, and documents they must send you.', 'سياسات يقرأها المزوّدون، وقوالب يعبّئونها، ومستندات يرسلونها إليكم.')}</p>
    <UploadNote result={one(s.upload)} lang={lang} />{matched && /^\d+$/.test(matched + added) && <p className="muted">{say(`Matched by code: ${matched}. Added as new: ${added}.`, `رُبط حسب الرمز: ${matched}. أُضيف كجديد: ${added}.`)}</p>}
    {all > 0 && <nav className="res-tabs" aria-label={say('Sections', 'الأقسام')}><Link href={path} aria-current={!f.section ? 'page' : undefined}>{say('All', 'الكل')} <span>{all}</span></Link>{sectionKeys.map((k) => { const n = sums.find((x) => x.section === k)?.n; return n ? <Link key={k} href={`${path}?section=${k}`} aria-current={f.section === k ? 'page' : undefined}>{sectionText[k][lang]} <span>{n}</span></Link> : null; })}</nav>}
    {all > 0 && <><Filters lang={lang} path={path} keep={f.section ? { section: f.section } : undefined} items={[{ name: 'q', label: say('Title, description or code', 'العنوان أو الوصف أو الرمز'), value: f.q }, { name: 'use', label: say('Type', 'النوع'), value: f.use, options: useKeys.map((k) => [k, useText[k][lang]]) }, { name: 'audience', label: say('Who sees it', 'من يراه'), value: f.audience, options: audienceKeys.map((k) => [k, audienceText[k][lang]]) }, { name: 'file', label: say('Show', 'عرض'), value: f.file, options: [['required', say('Required', 'الإلزامي')], ['missing', say('Without a file', 'بلا ملف')]] }]} /><ExportLinks lang={lang} list="resources" query={f} /></>}
    {sectionKeys.map((k) => { const list = rows.filter((r) => r.section === k); return list.length > 0 && <div className="res-group" key={k}><h2 className="mid">{sectionText[k][lang]}</h2><ul className="res-list">{list.map((r) => { const files = [r.fileId, r.fileArId].filter(Boolean).length; const n = waiting.find((x) => x.id === r.id)?.n; return <li key={r.id}><div><b><Link href={`${path}/${r.id}`}><bdi>{nameOf(r, lang)}</bdi></Link></b>{r.code && <span className="muted"> <bdi>{r.code}</bdi></span>}{aboutOf(r, lang) && <p className="muted" dir="auto">{aboutOf(r, lang)}</p>}</div>
      <p className="tags plain"><span className="status plainly">{useText[r.use][lang]}</span>{r.required && <span className="status">{say('Required', 'إلزامي')}</span>}{n ? <span className="status suspended">{say(`${n} to check`, `${n} للمراجعة`)}</span> : null}</p>
      <p className="muted">{r.use === 'upload' ? say('No file needed', 'لا يحتاج إلى ملف') : files === 0 ? <Link href={`${path}/${r.id}#file`}>{say('Add its file', 'أضف الملف')}</Link> : <>{r.fileId && <a href={`/api/provider-files/${r.fileId}`}>{r.fileArId ? say('English', 'الإنجليزية') : say('Download', 'تنزيل')}</a>}{files === 2 && say(', ', '، ')}{r.fileArId && <a href={`/api/provider-files/${r.fileArId}`}>{say('Arabic', 'العربية')}</a>}</>}</p>
      <p className="muted">{audienceText[r.audience][lang]}</p></li>; })}</ul></div>; })}
    {!rows.length && <p>{all ? say('Nothing matches.', 'لا توجد نتائج.') : say('Nothing here yet. Start with the suggested list below.', 'لا يوجد شيء بعد. ابدأ بالقائمة المقترحة أدناه.')}</p>}
    <div className="group" id="start"><div className="stack"><h2>{say('Suggested list', 'القائمة المقترحة')}</h2><p className="muted">{say('The names from your company documents and your earlier program, already sorted. Providers see nothing until you choose to show it.', 'أسماء من مستندات شركتكم وبرنامجكم السابق، مرتبة وجاهزة. لا يرى المزوّدون شيئاً حتى تختار إظهاره.')}</p></div><ActionForm compact lang={lang} action={addSuggested.bind(null, lang)} submit={say('Add the suggested list', 'إضافة القائمة المقترحة')} busy="…" /></div>
    <div className="group" id="files"><div className="stack"><h2>{say('Upload many files', 'رفع عدة ملفات')}</h2><p className="muted">{say('A file named ICPD-F025-01_BI.docx goes to the entry with code F025-01. A file ending in _AR becomes its Arabic version.', 'الملف المسمى ICPD-F025-01_BI.docx يُربط بالعنصر ذي الرمز F025-01، والملف المنتهي بـ ‎_AR يصبح نسخته العربية.')}</p></div><FileForm lang={lang} many submit={say('Upload', 'رفع')} /></div>
    {all > 0 && <div className="group" id="show"><div className="stack"><h2>{say('Show a whole section', 'إظهار قسم كامل')}</h2><p className="muted">{say('An entry without its file stays hidden from providers.', 'العنصر الذي ينقصه ملف يبقى مخفياً عن المزوّدين.')}</p></div><ActionForm lang={lang} action={showSection.bind(null, lang)} submit={say('Apply', 'تطبيق')} busy="…"><div className="pair"><SelectField id="sh-s" name="section" label={say('Section', 'القسم')} empty={say('Choose a section', 'اختر القسم')} options={[['every', say('All sections', 'كل الأقسام')], ...sectionKeys.map((k): [string, string] => [k, sectionText[k][lang]])]} /><SelectField id="sh-a" name="audience" label={say('Who sees it', 'من يراه')} empty={say('Choose', 'اختر')} options={audienceKeys.map((k) => [k, audienceText[k][lang]])} /></div></ActionForm></div>}
    <div className="group" id="add"><h2>{say('Add one', 'إضافة عنصر')}</h2><ResourceForm lang={lang} /></div>
  </div></section>;
}
