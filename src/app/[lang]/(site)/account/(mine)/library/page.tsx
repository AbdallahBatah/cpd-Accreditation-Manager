import { and, desc, eq } from 'drizzle-orm';
import { Signatures, UploadForm, UploadNote } from '@/components/ProviderParts';
import { db } from '@/db';
import { providerFiles } from '@/db/schema';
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
  const open = !!p && p.active && p.stage === 'accredited'; const shared = open ? await db().select().from(providerFiles).where(and(eq(providerFiles.kind, 'resource'))).orderBy(desc(providerFiles.createdAt)) : [];
  const logo = own.find((f) => f.kind === 'logo' && f.approved), waiting = own.find((f) => f.kind === 'logo' && !f.approved), agreements = own.filter((f) => f.kind === 'agreement'), others = own.filter((f) => f.kind === 'file');
  const list = (files: typeof own) => <ul className="plain-list">{files.map((f) => <li key={f.id}><b><a href={`/api/provider-files/${f.id}`}><bdi>{(lang === 'ar' && f.titleAr) || f.title}</bdi></a></b> <span className="muted">{fileSize(f.size, lang)}</span>{f.description && <p dir="auto">{f.description}</p>}</li>)}</ul>;
  // eslint-disable-next-line @next/next/no-img-element
  const picture = (id: string) => <img className="their-logo" src={`/api/provider-files/${id}`} alt={say('Your logo', 'شعارك')} />;
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Files and logo', 'الملفات والشعار')}</h1>
      <UploadNote result={one((await searchParams).upload)} lang={lang} />
      <div className="group"><h2>{say('Library', 'المكتبة')}</h2>{!open ? <p>{say('Templates and guides open here once you are accredited.', 'تُفتح النماذج والأدلة هنا بعد حصولك على الاعتماد.')}</p> : shared.length ? list(shared) : <p>{say('No documents yet.', 'لا توجد ملفات بعد.')}</p>}</div>
      <div className="group"><h2>{say('Your agreements', 'اتفاقياتك')}</h2>{agreements.length ? list(agreements) : <p>{say('None yet.', 'لا توجد اتفاقيات بعد.')}</p>}</div>
      {others.length > 0 && <div className="group"><h2>{say('Your files', 'ملفاتك')}</h2>{list(others)}</div>}
      {p && <div className="group"><div className="stack"><h2>{say('Your logo', 'شعارك')}</h2><p className="muted">{say('It appears on your certificates once we have approved it.', 'يظهر على شهاداتك بعد أن نوافق عليه.')}</p></div><div className="stack">
        {logo && picture(logo.id)}{waiting && <div className="notice"><p>{say('Waiting for approval', 'بانتظار الموافقة')}</p>{picture(waiting.id)}</div>}
        {['owner', 'editor'].includes(membership.role) && <UploadForm lang={lang} kind="logo" submit={logo || waiting ? say('Send another logo', 'إرسال شعار آخر') : say('Send your logo', 'إرسال الشعار')} />}</div></div>}
      {p && <div className="group" id="signatures"><div className="stack"><h2>{say('Signatures', 'التواقيع')}</h2><p className="muted">{say('Choose them when you issue certificates. Only add a signature with its owner’s permission.', 'تختار منها عند إصدار الشهادات. لا تضف توقيعاً إلا بموافقة صاحبه.')}</p></div>
        <Signatures lang={lang} list={await signaturesOf([p.id])} manage={['owner', 'editor'].includes(membership.role)} /></div>}
    </div></section>
  );
}
