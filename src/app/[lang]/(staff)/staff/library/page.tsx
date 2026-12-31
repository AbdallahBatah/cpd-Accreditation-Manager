import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { editFile, removeFile } from '@/actions/providers';
import { ActionForm, AreaField, Field } from '@/components/ActionForm';
import { Filters, likeText } from '@/components/Filters';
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
  const { lang } = await read(params); const say = words(lang); await requireFull(lang); const s = await searchParams; const q = one(s.q).trim().slice(0, 80); const optional = say('(optional)', '(اختياري)');
  const files = await db().select().from(providerFiles).where(and(eq(providerFiles.kind, 'resource'), q ? or(...[providerFiles.title, providerFiles.titleAr, providerFiles.description, providerFiles.name].map((c) => ilike(c, likeText(q)))) : undefined)).orderBy(desc(providerFiles.createdAt));
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Library', 'المكتبة')}</h1>
      <p style={{ marginBottom: '1.6rem' }}>{say('Templates and guides that accredited providers can download from their accounts.', 'نماذج وأدلة ينزّلها المزوّدون المعتمدون من حساباتهم.')}</p>
      <UploadNote result={one(s.upload)} lang={lang} />
      {(files.length > 0 || q) && <Filters lang={lang} path={`/${lang}/staff/library`} items={[{ name: 'q', label: say('Title or description', 'العنوان أو الوصف'), value: q }]} />}
      {files.length ? <ul className="plain-list">{files.map((f) => <li key={f.id}><b><a href={`/api/provider-files/${f.id}`}><bdi>{(lang === 'ar' && f.titleAr) || f.title}</bdi></a></b> <span className="muted">{fileSize(f.size, lang)}</span>{f.description && <p dir="auto">{f.description}</p>}<details className="sure"><summary>{say('Edit', 'تعديل')}</summary><ActionForm action={editFile.bind(null, lang, f.id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><div className="pair"><Field name="title" id={`t-${f.id}`} label={say('Title', 'العنوان')} defaultValue={f.title} maxLength={200} dir="auto" /><Field name="titleAr" id={`ta-${f.id}`} label={say('Title in Arabic', 'العنوان بالعربية')} optional={optional} defaultValue={f.titleAr ?? ''} maxLength={200} dir="rtl" /></div><AreaField name="description" id={`d-${f.id}`} label={say('Description', 'الوصف')} optional={optional} defaultValue={f.description ?? ''} maxLength={500} rows={2} /></ActionForm></details><ActionForm compact action={removeFile.bind(null, lang, f.id)} submit={say('Delete', 'حذف')} busy="…" className="link-btn" /></li>)}</ul> : <p>{q ? say('Nothing matches.', 'لا توجد نتائج.') : say('No documents yet.', 'لا توجد ملفات بعد.')}</p>}
      <div className="group" style={{ marginTop: '2.5rem' }}><h2>{say('Add a document', 'إضافة ملف')}</h2><UploadForm lang={lang} kind="resource" titled submit={say('Add to the library', 'إضافة إلى المكتبة')} /></div>
    </div></section>
  );
}
