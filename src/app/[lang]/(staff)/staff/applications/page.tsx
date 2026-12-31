import { and, asc, count, eq, isNull, sql } from 'drizzle-orm';
import Link from 'next/link';
import { categoryName } from '@/components/ApplicationParts';
import { countryName } from '@/content/countries';
import { db } from '@/db';
import { activities, applications, applicationStatus, organisations } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { statusText, type Status } from '@/lib/applications';
import { words } from '@/lib/form';
import { one, read, type PageParams } from '@/lib/page';
import { stamp } from '@/lib/stamp';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/applications');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { roles } = await requireStaff(lang, ['sales', 'finance', 'administration']);
  // Drafts belong to the client alone until a quotation is asked for.
  const shown = applicationStatus.enumValues.filter((s) => s !== 'draft');
  const first: Status = roles.includes('administration') ? 'submitted' : 'awaiting_quote';
  const wanted = one((await searchParams).status);
  const status = shown.find((s) => s === wanted) ?? first;
  const counts = await db().select({ s: applications.status, n: count() }).from(applications).groupBy(applications.status);
  const rows = await db().select({ a: applications, o: organisations, categories: sql<string[] | null>`array_agg(${activities.category}) filter (where ${activities.id} is not null)` }).from(applications)
    .innerJoin(organisations, eq(organisations.id, applications.organisationId)).leftJoin(activities, and(eq(activities.applicationId, applications.id), isNull(activities.removedAt)))
    .where(eq(applications.status, status)).groupBy(applications.id, organisations.id).orderBy(asc(applications.updatedAt)).limit(200);
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Applications', 'الطلبات')}</h1>
      <nav className="tabs" aria-label={say('Status', 'الحالة')}><ul>{shown.map((s) => <li key={s}><a href={`?status=${s}`} aria-current={s === status ? 'page' : undefined}>{statusText[s].name[lang]} ({counts.find((c) => c.s === s)?.n ?? 0})</a></li>)}</ul></nav>
      {!rows.length ? <p>{say('Nothing here.', 'لا يوجد شيء هنا.')}</p> : (
        <div className="scroll" tabIndex={0} role="region" aria-label={say('Applications', 'الطلبات')}><table>
          <thead><tr><th>{say('Number', 'الرقم')}</th><th>{say('Client', 'العميل')}</th><th>{say('Activities', 'الأنشطة')}</th><th>{say('Last change', 'آخر تغيير')}</th></tr></thead>
          <tbody>{rows.map(({ a, o, categories }) => { const c = categories ?? []; return (
            <tr key={a.id}><td><Link href={`/${lang}/staff/applications/${a.id}`}>{a.number}</Link></td><td><b><bdi>{o.legalName}</bdi></b><br /><span className="muted">{countryName(o.country, lang)}</span></td>
              <td>{c.length}<br /><span className="muted">{[...new Set(c)].map((x) => categoryName(x, lang)).join(say('; ', '؛ '))}</span></td><td>{stamp(a.updatedAt, lang)}</td></tr>); })}</tbody>
        </table></div>
      )}
    </div></section>
  );
}
