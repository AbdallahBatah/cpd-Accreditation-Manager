import { and, desc, eq, inArray, isNotNull, ne } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { removeResource, sendResource } from '@/actions/resources';
import { ActionForm, AreaField, Field, SelectField, Tick } from '@/components/ActionForm';
import { ItemTable } from '@/components/ItemTable';
import { UploadNote } from '@/components/ProviderParts';
import { FileForm, nameOf, ResourceForm } from '@/components/ResourceParts';
import { audienceText, useText } from '@/content/resource-list';
import { db } from '@/db';
import { providerFiles, providers, resourceItems, resources } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { isId } from '@/lib/applications';
import { fileSize } from '@/lib/file-types';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { mailReady } from '@/lib/mail';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/library');
export default async function Page({ params, searchParams }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const { id } = await params; const say = words(lang); await requireFull(lang); const [r] = isId(id) ? await db().select().from(resources).where(eq(resources.id, id)) : []; if (!r) notFound(); const ids = [r.fileId, r.fileArId].filter((x): x is string => !!x); const path = `/${lang}/staff/library`; const optional = say('(optional)', '(اختياري)');
  const [files, items, list] = await Promise.all([ids.length ? db().select().from(providerFiles).where(inArray(providerFiles.id, ids)) : [], db().select({ i: resourceItems, name: providers.name, title: resources.title, titleAr: resources.titleAr, file: providerFiles.name }).from(resourceItems).innerJoin(providers, eq(providers.id, resourceItems.providerId)).innerJoin(resources, eq(resources.id, resourceItems.resourceId)).leftJoin(providerFiles, eq(providerFiles.id, resourceItems.fileId)).where(eq(resourceItems.resourceId, id)).orderBy(desc(resourceItems.sentAt)).limit(50), db().select({ id: providers.id, name: providers.name }).from(providers).where(and(ne(providers.stage, 'rejected'), eq(providers.active, true), isNotNull(providers.organisationId))).orderBy(providers.name)]);
  return <section className="band sheet"><div className="wrap">
    <p><Link href={path}>{say('Resources and templates', 'الموارد والقوالب')}</Link></p><h1 className="acct-title"><bdi>{nameOf(r, lang)}</bdi></h1><p className="tags plain"><span className="status plainly">{useText[r.use][lang]}</span>{r.required && <span className="status">{say('Required', 'إلزامي')}</span>} <span className="muted">{audienceText[r.audience][lang]}</span></p><UploadNote result={one((await searchParams).upload)} lang={lang} />
    {r.use !== 'upload' && <div className="group" id="file"><div className="stack"><h2>{say('Files', 'الملفات')}</h2><p className="muted">{say('A new file takes the place of the old one.', 'الملف الجديد يحل محل القديم.')}</p></div><div className="stack">{([['en', r.fileId, say('English or bilingual', 'الإنجليزية أو ثنائية اللغة')], ['ar', r.fileArId, say('Arabic', 'العربية')]] as const).map(([side, at, label]) => { const f = files.find((x) => x.id === at); return <div key={side}><h3>{label}</h3>{f && <p><a href={`/api/provider-files/${f.id}`}><bdi>{f.name}</bdi></a> <span className="muted">{fileSize(f.size, lang)}</span></p>}<FileForm lang={lang} id={id} side={side} submit={f ? say('Replace', 'استبدال') : say('Upload', 'رفع')} /></div>; })}</div></div>}
    <div className="group" id="send"><div className="stack"><h2>{say('Send to a company', 'إرسال إلى شركة')}</h2><p className="muted">{r.use === 'read' ? say('It appears in their account, where they confirm that they read it.', 'يظهر في حساب الشركة، وتؤكد أنها قرأته.') : say('It appears in their account, where they upload the completed file.', 'يظهر في حساب الشركة، وترفع الملف بعد تعبئته.')}</p></div><ActionForm lang={lang} resetOnOk action={sendResource.bind(null, lang, id)} submit={say('Send', 'إرسال')} busy="…"><SelectField name="provider" label={say('Company', 'الشركة')} empty={say('Choose a company', 'اختر الشركة')} options={[['accredited', say('All accredited providers', 'كل المزوّدين المعتمدين')], ...list.map((p): [string, string] => [p.id, p.name])]} /><Field name="dueOn" type="date" label={say('Needed by', 'مطلوب قبل')} optional={optional} /><AreaField name="note" label={say('Note', 'ملاحظة')} optional={optional} rows={2} maxLength={1000} />{mailReady() && <><Tick name="tell" defaultChecked>{say('Email them too', 'إرسال بريد أيضاً')}</Tick><div className="gap" /></>}</ActionForm></div>
    {items.length > 0 && <div className="block" id="companies"><h2>{say('Companies', 'الشركات')}</h2><ItemTable lang={lang} rows={items} />{items.length === 50 && <p><Link href={`${path}/returned?resource=${id}`}>{say('See all', 'عرض الكل')}</Link></p>}</div>}
    <div className="group" id="details"><h2>{say('Details', 'البيانات')}</h2><ResourceForm lang={lang} r={r} /></div>
    <div className="group"><h2>{say('Delete', 'حذف')}</h2><details className="sure"><summary>{say('Delete this entry', 'حذف هذا العنصر')}</summary><p>{say('Its files and the record of who received it are deleted. Files that providers returned stay in their own pages.', 'تُحذف ملفاته وسجل من استلمه. تبقى الملفات التي أعادها المزوّدون في صفحاتهم.')}</p><ActionForm compact lang={lang} action={removeResource.bind(null, lang, id)} submit={say('Delete', 'حذف')} busy="…" className="btn line" /></details></div>
  </div></section>;
}
