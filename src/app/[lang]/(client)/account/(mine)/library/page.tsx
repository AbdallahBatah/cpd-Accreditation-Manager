import { and, desc, eq, ne } from 'drizzle-orm';
import Link from 'next/link';
import { removeOwnDesign } from '@/actions/designs';
import { ActionForm } from '@/components/ActionForm';
import { DesignForm } from '@/components/DesignForm';
import { Signatures, UploadForm, UploadNote } from '@/components/ProviderParts';
import { db } from '@/db';
import { designs, providerFiles } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { signaturesOf } from '@/lib/certificate-extras';
import { fileSize } from '@/lib/file-types';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { providerOf } from '@/lib/providers';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'الملفات والشعار' : 'Files and logo' });
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { organisation, membership } = await requireClient(lang); const p = await providerOf(organisation.id);
  const own = p ? await db().select().from(providerFiles).where(and(eq(providerFiles.providerId, p.id), eq(providerFiles.shared, true))).orderBy(desc(providerFiles.createdAt)) : [];
  const mine = p ? await db().select().from(designs).where(and(eq(designs.providerId, p.id), ne(designs.state, 'off'))).orderBy(desc(designs.createdAt)) : [];
  const logo = own.find((f) => f.kind === 'logo' && f.approved), waiting = own.find((f) => f.kind === 'logo' && !f.approved), agreements = own.filter((f) => f.kind === 'agreement'), others = own.filter((f) => f.kind === 'file');
  const list = (files: typeof own) => <ul className="plain-list">{files.map((f) => <li key={f.id}><b><a href={`/api/provider-files/${f.id}`}><bdi>{(lang === 'ar' && f.titleAr) || f.title}</bdi></a></b> <span className="muted">{fileSize(f.size, lang)}</span>{f.description && <p dir="auto">{f.description}</p>}</li>)}</ul>;
  // eslint-disable-next-line @next/next/no-img-element
  const picture = (id: string) => <img className="their-logo" src={`/api/provider-files/${id}`} alt={say('Your logo', 'شعارك')} />;
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Files and logo', 'الملفات والشعار')}</h1>
      <UploadNote result={one((await searchParams).upload)} lang={lang} />
      <p><Link href={`/${lang}/account/resources`}>{say('Templates and policies from us are on their own page', 'النماذج والسياسات التي نرسلها في صفحة خاصة بها')}</Link></p>
      <div className="group"><h2>{say('Your agreements', 'اتفاقياتك')}</h2>{agreements.length ? list(agreements) : <p>{say('None yet.', 'لا توجد اتفاقيات بعد.')}</p>}</div>
      {others.length > 0 && <div className="group"><h2>{say('Your files', 'ملفاتك')}</h2>{list(others)}</div>}
      {p && <div className="group"><div className="stack"><h2>{say('Your logo', 'شعارك')}</h2><p className="muted">{say('It appears on your certificates once we have approved it.', 'يظهر على شهاداتك بعد أن نوافق عليه.')}</p></div><div className="stack">
        {logo && picture(logo.id)}{waiting && <div className="notice"><p>{say('Waiting for approval', 'بانتظار الموافقة')}</p>{picture(waiting.id)}</div>}
        {['owner', 'editor'].includes(membership.role) && <UploadForm lang={lang} kind="logo" submit={logo || waiting ? say('Send another logo', 'إرسال شعار آخر') : say('Send your logo', 'إرسال الشعار')} />}</div></div>}
      {p && ['owner', 'editor'].includes(membership.role) && <div className="group" id="designs"><div className="stack"><h2>{say('Your certificate designs', 'تصاميم شهاداتك')}</h2><p className="muted">{say('Six ready designs are always there when you issue certificates. You can also upload your own.', 'تجد ستة تصاميم جاهزة دائماً عند إصدار الشهادات، ويمكنك أيضاً رفع تصميمك.')}</p></div><div className="stack">
        {mine.length > 0 && <ul className="plain-list">{mine.map((x) => <li key={x.id}><b><bdi>{x.name}</bdi></b> <span className={`status ${x.state === 'approved' ? 'active' : 'plainly'}`}>{x.state === 'approved' ? say('Approved', 'موافق عليه') : say('Waiting for approval', 'بانتظار الموافقة')}</span> <a href={`/api/designs/${x.id}`} target="_blank">{say('Preview', 'معاينة')}</a><ActionForm compact lang={lang} action={removeOwnDesign.bind(null, lang, x.id)} submit={say('Remove', 'إزالة')} busy="…" className="link-btn" /></li>)}</ul>}<DesignForm lang={lang} as="client" /></div></div>}
      {p && <div className="group" id="signatures"><div className="stack"><h2>{say('Signatures', 'التواقيع')}</h2><p className="muted">{say('Choose them when you issue certificates. Only add a signature with its owner’s permission.', 'تختار منها عند إصدار الشهادات. لا تضف توقيعاً إلا بموافقة صاحبه.')}</p></div>
        <Signatures lang={lang} list={await signaturesOf([p.id])} manage={['owner', 'editor'].includes(membership.role)} /></div>}
    </div></section>
  );
}
