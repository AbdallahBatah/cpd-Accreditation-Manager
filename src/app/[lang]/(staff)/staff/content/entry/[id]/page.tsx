import { eq } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { removeEntry, saveEntry } from '@/actions/content';
import { ActionForm, AreaField, Field, Tick } from '@/components/ActionForm';
import { db } from '@/db';
import { siteEntries } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { isId } from '@/lib/applications';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/content');
export default async function Page({ params, searchParams }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const say = words(lang); const { id } = await params;
  await requireStaff(lang, ['administration', 'system']);
  const fresh = id === 'new-page' ? 'page' : id === 'new-question' ? 'question' : null;
  const [e] = !fresh && isId(id) ? await db().select().from(siteEntries).where(eq(siteEntries.id, id)) : [];
  if (!fresh && !e) notFound();
  const kind = fresh ?? (e.kind === 'page' ? 'page' : 'question'); const page = kind === 'page'; const optional = say('(optional)', '(اختياري)');
  const area = (l: 'En' | 'Ar') => ({ dir: l === 'En' ? 'ltr' as const : 'rtl' as const, lang: l === 'En' ? 'en' : 'ar' });
  const both = (key: 'title' | 'lead' | 'body', label: string, rows?: number) => <div className="pair">{(['En', 'Ar'] as const).map((l) => rows
    ? <AreaField key={l} name={`${key}${l}`} label={`${label} (${l === 'En' ? 'English' : 'العربية'})`} defaultValue={e?.[`${key}${l}`] ?? ''} rows={rows} maxLength={key === 'body' ? 30_000 : 500} {...area(l)} />
    : <Field key={l} name={`${key}${l}`} label={`${label} (${l === 'En' ? 'English' : 'العربية'})`} defaultValue={e?.[`${key}${l}`] ?? ''} maxLength={200} autoComplete="off" {...area(l)} />)}</div>;
  return (
    <section className="band sheet"><div className="wrap">
      <p><Link href={`/${lang}/staff/content`}>{say('All content', 'كل المحتوى')}</Link></p>
      <h1 className="acct-title">{e ? <bdi>{lang === 'ar' ? e.titleAr : e.titleEn}</bdi> : page ? say('Add a page', 'إضافة صفحة') : say('Add a question', 'إضافة سؤال')}</h1>
      {e?.published && <p style={{ marginBottom: '1.6rem' }}><Link href={`/${lang}${page ? `/info/${e.slug}` : '/faq'}`} target="_blank">{say('Open it on the website', 'فتحها في الموقع')}</Link></p>}
      {one((await searchParams).done) === '1' && <p className="notice good" role="status">{say('Saved.', 'تم الحفظ.')}</p>}
      <ActionForm action={saveEntry.bind(null, lang, kind, e?.id ?? null)} submit={say('Save', 'حفظ')} busy={say('Saving', 'جارٍ الحفظ')}>
        {both('title', page ? say('Title', 'العنوان') : say('Question', 'السؤال'))}
        {page && <Field name="slug" label={say('Address', 'عنوان الرابط')} hint={say('Small English letters and dashes. The page opens at /info/ followed by this.', 'أحرف إنجليزية صغيرة وشرطات. تُفتح الصفحة على ‎/info/‎ متبوعاً بما تكتبه.')} defaultValue={e?.slug ?? ''} maxLength={60} dir="ltr" autoComplete="off" spellCheck={false} />}
        {page && both('lead', `${say('Introduction', 'المقدمة')} ${optional}`, 2)}
        {page && <p className="muted">{say('In the text, leave an empty line between paragraphs. Start a line with ## for a heading, or with - for a list item.', 'اترك سطراً فارغاً بين الفقرات. ابدأ السطر بعلامة ## لعنوان، أو بعلامة - لعنصر في قائمة.')}</p>}
        {both('body', page ? say('Text', 'النص') : say('Answer', 'الإجابة'), page ? 14 : 5)}
        <Field name="position" label={say('Order', 'الترتيب')} hint={say('Lower numbers come first', 'الرقم الأصغر يظهر أولاً')} defaultValue={String(e?.position ?? 0)} inputMode="numeric" maxLength={4} dir="ltr" />
        <Tick name="published" defaultChecked={e?.published}>{say('Published: everyone can see it', 'منشور: يظهر للجميع')}</Tick>
        {page && <Tick name="inFooter" defaultChecked={e?.inFooter}>{say('Show a link at the bottom of every page', 'إظهار رابط لها أسفل كل صفحة')}</Tick>}<div className="gap" />
      </ActionForm>
      {e && <details className="sure"><summary>{say('Delete', 'حذف')}</summary><p>{say('It disappears from the website at once. To hide it for a while, untick "Published" instead.', 'ستختفي من الموقع فوراً. لإخفائها مؤقتاً، ألغِ تحديد «منشور» بدلاً من ذلك.')}</p><ActionForm compact action={removeEntry.bind(null, lang, e.id)} submit={say('Delete', 'حذف')} busy="…" /></details>}
    </div></section>
  );
}
