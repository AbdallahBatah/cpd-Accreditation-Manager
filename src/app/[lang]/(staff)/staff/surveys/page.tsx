import { count, desc, eq, sql } from 'drizzle-orm';
import Link from 'next/link';
import { ExportLinks } from '@/components/ExportLinks';
import { Filters, PER_PAGE, pageOf, Pages } from '@/components/Filters';
import { Stars } from '@/components/LearnerParts';
import { db } from '@/db';
import { certificates, providers, surveys } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { isId } from '@/lib/applications';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { staffTitle } from '@/lib/staff-pages';
import { stamp } from '@/lib/stamp';

export const generateMetadata = staffTitle('/surveys');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); await requireFull(lang); const s = await searchParams; const provider = isId(one(s.provider)) ? one(s.provider) : ''; const page = pageOf(one(s.page)); const path = `/${lang}/staff/surveys`; const where = provider ? eq(surveys.providerId, provider) : undefined;
  const mean = (k: 'company' | 'trainer' | 'icpd') => sql<number | null>`round(avg(${surveys[k]}), 1)::float`;
  const [rows, [all], by] = await Promise.all([
    db().select({ s: surveys, c: certificates }).from(surveys).innerJoin(certificates, eq(certificates.id, surveys.certificateId)).where(where).orderBy(desc(surveys.createdAt)).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db().select({ n: count(), company: mean('company'), trainer: mean('trainer'), icpd: mean('icpd') }).from(surveys).where(where),
    db().select({ id: providers.id, name: providers.name, n: count(), company: mean('company'), trainer: mean('trainer') }).from(surveys).innerJoin(providers, eq(providers.id, surveys.providerId)).groupBy(providers.id).orderBy(desc(count()))]);
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Learner ratings', 'تقييمات المتدربين')}</h1>
      <Filters lang={lang} path={path} items={[{ name: 'provider', label: say('Provider', 'المزوّد'), value: provider, options: by.map((p) => [p.id, p.name]) }]} />
      <dl className="figures">{[[say('Ratings', 'عدد التقييمات'), all.n], [say('Companies', 'الشركات'), all.company ?? '–'], [say('Trainers', 'المدربون'), all.trainer ?? '–'], ['International CPD', all.icpd ?? '–']].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {all.n > 0 && <ExportLinks lang={lang} list="surveys" query={{ provider }} />}
      {!provider && by.length > 0 && <div className="block"><h2>{say('By provider', 'حسب المزوّد')}</h2><div className="scroll" tabIndex={0} role="region" aria-label={say('By provider', 'حسب المزوّد')}><table><thead><tr><th>{say('Provider', 'المزوّد')}</th><th>{say('Ratings', 'التقييمات')}</th><th>{say('Company', 'الشركة')}</th><th>{say('Trainer', 'المدرب')}</th></tr></thead><tbody>{by.map((p) => <tr key={p.id}><td><Link href={`${path}?provider=${p.id}`}><bdi>{p.name}</bdi></Link></td><td>{p.n}</td><td>{p.company} <Stars n={p.company} lang={lang} /></td><td>{p.trainer} <Stars n={p.trainer} lang={lang} /></td></tr>)}</tbody></table></div></div>}
      <div className="block"><h2>{say('Answers', 'الإجابات')}</h2>{rows.length ? <ul className="plain-list">{rows.map(({ s: x, c }) => <li key={x.id}><b><bdi>{c.title}</bdi></b> <span className="muted"><bdi>{c.provider}</bdi>. <bdi>{c.learner}</bdi>. {stamp(x.createdAt, lang)}</span><br />{say('Company ', 'الشركة ')}<Stars n={x.company} lang={lang} /> {x.trainer && <>{say('Trainer ', 'المدرب ')}<Stars n={x.trainer} lang={lang} /></>} {x.icpd && <>ICPD <Stars n={x.icpd} lang={lang} /></>}{x.comment && <p dir="auto">{x.comment}</p>}</li>)}</ul> : <p>{say('No ratings yet.', 'لا توجد تقييمات بعد.')}</p>}<Pages lang={lang} path={path} query={{ provider }} page={page} total={all.n} /></div>
    </div></section>
  );
}
