import { desc, eq } from 'drizzle-orm';
import { removeFile } from '@/actions/providers';
import { ActionForm } from '@/components/ActionForm';
import { UploadForm, UploadNote } from '@/components/ProviderParts';
import { db } from '@/db';
import { providerFiles } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { fileSize } from '@/lib/file-types';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/library');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); await requireFull(lang);
  const files = await db().select().from(providerFiles).where(eq(providerFiles.kind, 'resource')).orderBy(desc(providerFiles.createdAt));
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Library', 'المكتبة')}</h1>
      <p style={{ marginBottom: '1.6rem' }}>{say('Templates and guides that accredited providers can download from their accounts.', 'نماذج وأدلة ينزّلها المزوّدون المعتمدون من حساباتهم.')}</p>
      <UploadNote result={one((await searchParams).upload)} lang={lang} />
      {files.length ? <ul className="plain-list">{files.map((f) => <li key={f.id}><b><a href={`/api/provider-files/${f.id}`}><bdi>{(lang === 'ar' && f.titleAr) || f.title}</bdi></a></b> <span className="muted">{fileSize(f.size, lang)}</span>{f.description && <p dir="auto">{f.description}</p>}<ActionForm compact action={removeFile.bind(null, lang, f.id)} submit={say('Delete', 'حذف')} busy="…" className="link-btn" /></li>)}</ul> : <p>{say('No documents yet.', 'لا توجد ملفات بعد.')}</p>}
      <div className="group" style={{ marginTop: '2.5rem' }}><h2>{say('Add a document', 'إضافة ملف')}</h2><UploadForm lang={lang} kind="resource" titled submit={say('Add to the library', 'إضافة إلى المكتبة')} /></div>
    </div></section>
  );
}
