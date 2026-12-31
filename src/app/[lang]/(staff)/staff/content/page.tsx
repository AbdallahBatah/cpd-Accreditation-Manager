import { desc } from 'drizzle-orm';
import Link from 'next/link';
import { db } from '@/db';
import { siteEntries, siteTexts } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { originals, pageTexts } from '@/lib/content';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/content');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  await requireStaff(lang, ['administration', 'system']);
  const [stored, added] = await Promise.all([db().select().from(siteTexts), db().select().from(siteEntries).orderBy(desc(siteEntries.kind), siteEntries.position, siteEntries.createdAt)]);
  const now = new Map(stored.map((t) => [t.key, t]));
  const q = one((await searchParams).q).trim().slice(0, 80).toLowerCase();
  const found = q ? pageTexts.flatMap((p) => p.keys.map((key) => ({ p, key, t: now.get(key) ?? originals.get(key)! }))).filter(({ t }) => t.en.toLowerCase().includes(q) || t.ar.includes(q)).slice(0, 60) : [];
  const adds = (kind: 'page' | 'question') => added.filter((e) => e.kind === kind).map((e) => <li key={e.id}><Link href={`/${lang}/staff/content/entry/${e.id}`}><bdi>{lang === 'ar' ? e.titleAr : e.titleEn}</bdi></Link> <span className="muted">{e.published ? say('Published', 'منشور') : say('Draft', 'مسودة')}</span></li>);
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Website content', 'محتوى الموقع')}</h1>
      <p style={{ marginBottom: '1.6rem' }}>{say('Change any wording in both languages. The original is always kept, so you can go back to it.', 'عدّل أي نص باللغتين. يبقى النص الأصلي محفوظاً، ويمكنك العودة إليه في أي وقت.')}</p>
      <form className="lookup" method="get" role="search"><div className="field"><label htmlFor="q">{say('Find a text on the website', 'ابحث عن نص في الموقع')}</label><input id="q" name="q" defaultValue={q} dir="auto" maxLength={80} /></div><button className="btn line">{say('Search', 'بحث')}</button></form>
      {q && <div className="dash"><h2>{say('Results', 'النتائج')}</h2>{found.length ? <ul className="plain-list">{found.map(({ p, key, t }) => <li key={p.id + key}><Link href={`/${lang}/staff/content/${p.id}#t-${key}`}><bdi>{t[lang].slice(0, 120)}</bdi></Link> <span className="muted">{p.label[lang]}</span></li>)}</ul> : <p>{say('Nothing matches.', 'لا توجد نتائج.')}</p>}</div>}
      <div className="dash"><h2>{say('Pages of the website', 'صفحات الموقع')}</h2><ul>{pageTexts.map((p) => { const changed = p.keys.filter((k) => now.has(k)).length; return (
        <li key={p.id}><Link href={`/${lang}/staff/content/${p.id}`}><span><b>{p.label[lang]}</b><span>{say(`Texts: ${p.keys.length}`, `النصوص: ${p.keys.length}`)}</span>{changed > 0 && <span className="fact">{say(`Changed: ${changed}`, `معدّلة: ${changed}`)}</span>}</span></Link></li>); })}</ul></div>
      <div className="dash two"><div><h2>{say('Pages you added', 'صفحات أضفتها')}</h2><ul className="plain-list">{adds('page')}</ul><p><Link className="btn line" href={`/${lang}/staff/content/entry/new-page`}>{say('Add a page', 'إضافة صفحة')}</Link></p></div>
        <div><h2>{say('Questions you added', 'أسئلة أضفتها')}</h2><ul className="plain-list">{adds('question')}</ul><p><Link className="btn line" href={`/${lang}/staff/content/entry/new-question`}>{say('Add a question', 'إضافة سؤال')}</Link></p></div></div>
    </div></section>
  );
}
