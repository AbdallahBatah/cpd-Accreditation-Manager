import { and, asc, count, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import Link from 'next/link';
import { categoryName } from '@/components/ApplicationParts';
import { Filters, likeText, PER_PAGE, pageOf, Pages, pick } from '@/components/Filters';
import { countryName, isCountry } from '@/content/countries';
import { services } from '@/content/services';
import { db } from '@/db';
import { activities, applications, applicationStatus, organisations, providers } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { statusText, type Status } from '@/lib/applications';
import { words } from '@/lib/form';
import { ownerChoices, staffList } from '@/lib/owners';
import { one, read, type PageParams } from '@/lib/page';
import { stamp } from '@/lib/stamp';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/applications');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { roles, user } = await requireStaff(lang, ['sales', 'finance', 'administration']);
  // Drafts belong to the client alone until a quotation is asked for.
  const shown = applicationStatus.enumValues.filter((s) => s !== 'draft');
  const first: Status = roles.includes('administration') ? 'submitted' : 'awaiting_quote';
  const s = await searchParams; const wanted = one(s.status); const path = `/${lang}/staff/applications`;
  const f = { q: one(s.q).trim().slice(0, 80), category: one(s.category), owner: one(s.owner).slice(0, 60), country: one(s.country) }; const page = pageOf(one(s.page)); const category = pick(f.category, services.map((x) => x.slug));
  const status = shown.find((s) => s === wanted) ?? first;
  const matches = and(
    f.q ? or(ilike(organisations.legalName, likeText(f.q)), sql`${applications.number}::text = ${f.q.replace(/^#/, '')}`) : undefined,
    !category ? undefined : sql`exists (select 1 from application_activities x where x.application_id = ${applications.id} and x.category = ${category} and x.removed_at is null)`,
    f.owner === 'none' ? isNull(providers.ownerId) : f.owner ? eq(providers.ownerId, f.owner === 'me' ? user.id : f.owner) : undefined, isCountry(f.country) ? eq(organisations.country, f.country) : undefined);
  const [counts, staff, places] = await Promise.all([
    db().select({ s: applications.status, n: count() }).from(applications).innerJoin(organisations, eq(organisations.id, applications.organisationId)).leftJoin(providers, eq(providers.organisationId, organisations.id)).where(matches).groupBy(applications.status),
    staffList(), db().selectDistinct({ c: organisations.country }).from(organisations)]);
  const rows = await db().select({ a: applications, o: organisations, owner: providers.ownerId, categories: sql<string[] | null>`array_agg(${activities.category}) filter (where ${activities.id} is not null)` }).from(applications)
    .innerJoin(organisations, eq(organisations.id, applications.organisationId)).leftJoin(activities, and(eq(activities.applicationId, applications.id), isNull(activities.removedAt))).leftJoin(providers, eq(providers.organisationId, organisations.id))
    .where(and(eq(applications.status, status), matches)).groupBy(applications.id, organisations.id, providers.id).orderBy(asc(applications.updatedAt), asc(applications.id)).limit(PER_PAGE).offset((page - 1) * PER_PAGE);
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Applications', 'الطلبات')}</h1>
      <nav className="tabs" aria-label={say('Status', 'الحالة')}><ul>{shown.map((s) => <li key={s}><a href={`?${new URLSearchParams([['status', s], ...Object.entries(f).filter(([, v]) => v)])}`} aria-current={s === status ? 'page' : undefined}>{statusText[s].name[lang]} ({counts.find((c) => c.s === s)?.n ?? 0})</a></li>)}</ul></nav>
      <Filters lang={lang} path={path} keep={{ status }} items={[
        { name: 'q', label: say('Company or application number', 'اسم الشركة أو رقم الطلب'), value: f.q }, { name: 'category', label: say('Category', 'الفئة'), value: category ?? '', options: services.map((x) => [x.slug, x.name[lang]]) },
        { name: 'owner', label: say('Responsible staff', 'الموظف المسؤول'), value: f.owner, options: [['me', say('Me', 'أنا')], ['none', say('Nobody', 'لا أحد')], ...ownerChoices(staff, f.owner)] },
        { name: 'country', label: say('Country', 'البلد'), value: f.country, options: places.map(({ c }): [string, string] => [c, countryName(c, lang)]).sort((a, b) => a[1].localeCompare(b[1], lang)) }]} />
      {!rows.length ? <p>{say('Nothing here.', 'لا يوجد شيء هنا.')}</p> : (
        <div className="scroll" tabIndex={0} role="region" aria-label={say('Applications', 'الطلبات')}><table>
          <thead><tr><th>{say('Number', 'الرقم')}</th><th>{say('Client', 'العميل')}</th><th>{say('Activities', 'الأنشطة')}</th><th>{say('Responsible', 'المسؤول')}</th><th>{say('Last change', 'آخر تغيير')}</th></tr></thead>
          <tbody>{rows.map(({ a, o, owner, categories }) => { const c = categories ?? []; return (
            <tr key={a.id}><td><Link href={`/${lang}/staff/applications/${a.id}`}>{a.number}</Link></td><td><b><bdi>{o.legalName}</bdi></b><br /><span className="muted">{countryName(o.country, lang)}</span></td>
              <td>{c.length}<br /><span className="muted">{[...new Set(c)].map((x) => categoryName(x, lang)).join(say('; ', '؛ '))}</span></td><td>{staff.find((x) => x.id === owner)?.name ?? <span className="muted">{say('Nobody', 'لا أحد')}</span>}</td><td>{stamp(a.updatedAt, lang)}</td></tr>); })}</tbody>
        </table></div>
      )}
      <Pages lang={lang} path={path} query={{ status, ...f }} page={page} total={counts.find((c) => c.s === status)?.n ?? 0} />
    </div></section>
  );
}
