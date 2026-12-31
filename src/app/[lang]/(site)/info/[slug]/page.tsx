import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { PageHead } from '@/components/ui';
import { entries, syncContent } from '@/lib/content';
import { pageMeta } from '@/lib/meta';
import { read, type PageParams } from '@/lib/page';

type P = PageParams<{ slug: string }>;
const find = async (slug: string) => { await syncContent(); return entries('page').find((e) => e.slug === slug); };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, slug } = await params; const e = await find(slug);
  return e ? pageMeta(lang, `/info/${slug}`, { en: e.titleEn, ar: e.titleAr }, { en: e.leadEn || e.titleEn, ar: e.leadAr || e.titleAr }) : {};
}

/** Plain text only: "## " makes a heading and "- " a list item. Nothing is treated as code. */
function format(body: string) {
  const out: ReactNode[] = []; let list: string[] = []; let text: string[] = [];
  const flush = () => {
    if (text.length) out.push(<p key={out.length}>{text.join(' ')}</p>);
    if (list.length) out.push(<ul className="stars" key={out.length}>{list.map((l, i) => <li key={i}>{l}</li>)}</ul>);
    text = []; list = [];
  };
  for (const line of body.split('\n').map((l) => l.trim())) {
    if (line.startsWith('## ')) { flush(); out.push(<h2 key={out.length}>{line.slice(3)}</h2>); }
    else if (line.startsWith('- ')) { if (text.length) flush(); list.push(line.slice(2)); }
    else if (!line) flush();
    else { if (list.length) flush(); text.push(line); }
  }
  flush();
  return out;
}

export default async function Page({ params }: P) {
  const { lang, ar } = await read(params);
  const e = await find((await params).slug);
  if (!e) notFound();
  return (
    <>
      <PageHead lang={lang} title={{ en: e.titleEn, ar: e.titleAr }} lead={{ en: e.leadEn, ar: e.leadAr }} />
      <div className="band"><div className="wrap prose">{format(ar ? e.bodyAr : e.bodyEn)}</div></div>
    </>
  );
}
