import { and, asc, count, desc, eq, gte, ilike, isNotNull, lt, lte, notInArray, sql } from 'drizzle-orm';
import Link from 'next/link';
import { quickStatus } from '@/actions/providers';
import { Numbers } from '@/components/Account';
import { Amount } from '@/components/Money';
import { ActionForm } from '@/components/ActionForm';
import { Filters, likeText, PER_PAGE, pageOf, Pages, pick } from '@/components/Filters';
import { ActiveTag, PaymentTag, StageTag } from '@/components/ProviderParts';
import { ProviderForm } from '@/components/RecordForms';
import { day } from '@/components/RecordResult';
import { countryName, isCountry } from '@/content/countries';
import { db } from '@/db';
import { providerPayment, providers, providerStage } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { words } from '@/lib/form';
import { ownerChoices, staffList } from '@/lib/owners';
import { providerFilter } from '@/lib/filters';
import { ExportLinks } from '@/components/ExportLinks';
import { one, read, type PageParams } from '@/lib/page';
import { paymentText, stageText } from '@/lib/providers';
import { SortTh } from '@/components/SortHead';
import { sorted } from '@/lib/sorting';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/providers');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const s = await searchParams;
  const { user } = await requireFull(lang);
  const { f, stage, payment, now, soon, where } = providerFilter(s, user.id); const page = pageOf(one(s.page)); const path = `/${lang}/staff/providers`; const { sort, order } = sorted(s, 'providers', desc(providers.createdAt), asc(providers.name)); const by = { path, query: f, sort };
  const n = (w: ReturnType<typeof eq> | undefined) => sql<number>`count(*) filter (where ${w})::int`;
  const [rows, [all], places, [sum], staff, held] = await Promise.all([
    // The table name is written out: inside a query on one table the library drops it, and "id" would then mean the inner row.
    db().select({ p: providers,
      courses: sql<number>`(select count(*)::int from accreditation_records r where r.provider_id = "providers"."id" and r.status = 'active' and r.expires_on >= ${now})`,
      certs: sql<number>`(select count(*)::int from learner_certificates x where x.provider_id = "providers"."id")`,
      owed: sql<{ c: string; v: number }[] | null>`(select json_agg(json_build_object('c', t.currency, 'v', t.v)) from (select u.currency, sum(u.v)::float v from (select ch.currency, ch.amount v from provider_charges ch where ch.provider_id = "providers"."id" and ch.removed_at is null union all select pp.currency, -pp.amount from provider_payments pp where pp.provider_id = "providers"."id" and pp.voided_at is null) u group by u.currency having sum(u.v) > 0) t)` }).from(providers).where(where).orderBy(...order).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db().select({ n: count() }).from(providers).where(where),
    db().selectDistinct({ c: providers.country }).from(providers).where(isNotNull(providers.country)),
    db().select({ all: count(), on: n(eq(providers.active, true)), off: n(eq(providers.active, false)), due: n(and(eq(providers.payment, 'due'), notInArray(providers.stage, ['applied', 'rejected']))), soon: n(and(gte(providers.accreditedUntil, now), lte(providers.accreditedUntil, soon))), past: n(lt(providers.accreditedUntil, now)) }).from(providers), staffList(),
    db().select({ id: providers.ownerId, n: count() }).from(providers).groupBy(providers.ownerId),
  ]);
  const has = new Map(held.map((h) => [h.id, h.n])); const owners = ownerChoices(staff, f.owner).map(([k, v]): [string, string] => [k, `${v} (${has.get(k) ?? 0})`]);
  const quick = (id: string, act: string, label: string) => <ActionForm compact action={quickStatus.bind(null, lang, id)} submit={label} busy="…" className="link-btn"><input type="hidden" name="do" value={act} /></ActionForm>;
  return (
    <section className="band sheet"><div className="wrap">
      <div className="title-line"><h1 className="acct-title">{say('Providers', 'المزوّدون')}</h1><a className="btn" href="#add">{say('Add a provider', 'إضافة مزوّد')}</a></div>
      <Numbers items={[
        { text: say('All providers', 'كل المزوّدين'), n: sum.all, href: path }, { text: say('Active', 'نشط'), n: sum.on, href: `${path}?active=yes` }, { text: say('Not active', 'غير نشط'), n: sum.off, href: `${path}?active=no`, bad: sum.off > 0 },
        { text: say('Have not paid', 'لم يدفعوا'), n: sum.due, href: `${path}?payment=due`, bad: sum.due > 0 }, { text: say('End within 90 days', 'ينتهون خلال 90 يوماً'), n: sum.soon, href: `${path}?ends=soon`, bad: sum.soon > 0 }, { text: say('Accreditation ended', 'انتهى اعتمادهم'), n: sum.past, href: `${path}?ends=past`, bad: sum.past > 0 }]} />
      <Filters lang={lang} path={path} keep={sort ? { sort } : undefined} items={[
        { name: 'q', label: say('Name, email or number', 'الاسم أو البريد أو الرقم'), value: f.q },
        { name: 'stage', label: say('Stage', 'المرحلة'), value: stage ?? '', options: providerStage.enumValues.map((v) => [v, stageText[v][lang]]) },
        { name: 'active', label: say('Account', 'الحساب'), value: f.active, options: [['yes', say('Active', 'نشط')], ['no', say('Not active', 'غير نشط')]] },
        { name: 'payment', label: say('Payment', 'الدفع'), value: payment ?? '', options: providerPayment.enumValues.map((v) => [v, paymentText[v][lang]]) },
        { name: 'ends', label: say('Accreditation', 'الاعتماد'), value: f.ends, options: [['soon', say('Ends within 90 days', 'ينتهي خلال 90 يوماً')], ['past', say('Has ended', 'انتهى')]] },
        { name: 'owner', label: say('Responsible staff', 'الموظف المسؤول'), value: f.owner, options: [['me', say('Me', 'أنا') + ` (${has.get(user.id) ?? 0})`], ['none', say('Nobody', 'لا أحد') + ` (${has.get(null) ?? 0})`], ...owners] },
        { name: 'country', label: say('Country', 'البلد'), value: f.country, options: places.map(({ c }): [string, string] => [c, isCountry(c) ? countryName(c, lang) : c]).sort((a, b) => a[1].localeCompare(b[1], lang)) },
      ]} />
      <p className="muted" role="status">{say(`Providers found: ${all.n}`, `عدد المزوّدين: ${all.n}`)}</p><ExportLinks lang={lang} list="providers" query={{ ...f, sort }} />
      {!rows.length ? <p style={{ marginTop: '1rem' }}>{say('Nobody here yet.', 'لا يوجد أحد هنا.')}</p> : <div className="scroll" tabIndex={0} role="region" aria-label={say('Providers', 'المزوّدون')}><table className="cards">
        <thead><tr><SortTh by={by} col="name">{say('Provider', 'المزوّد')}</SortTh><SortTh by={by} col="stage">{say('Status', 'الحالة')}</SortTh><SortTh by={by} col="until">{say('Accreditation', 'الاعتماد')}</SortTh><SortTh by={by} col="courses">{say('Courses', 'الدورات')}</SortTh><SortTh by={by} col="certificates">{say('Certificates', 'الشهادات')}</SortTh><th>{say('Left to pay', 'المتبقي عليه')}</th><SortTh by={by} col="owner">{say('Responsible', 'المسؤول')}</SortTh></tr></thead>
        <tbody>{rows.map(({ p, courses, certs, owed }) => <tr key={p.id}>
          <td><b><Link href={`${path}/${p.id}`}><bdi>{(lang === 'ar' && p.nameAr) || p.name}</bdi></Link></b><br /><span className="muted">{p.kind === 'individual' ? say('Trainer', 'مدرّب') : say('Organisation', 'مؤسسة')}, {isCountry(p.country) ? countryName(p.country, lang) : p.country}{p.number && <><br /><bdi>{p.number}</bdi></>}{p.phone && <><br /><a href={`tel:${p.phone.replace(/[^+\d]/g, '')}`}><bdi>{p.phone}</bdi></a></>}</span></td>
          <td data-l={say('Status', 'الحالة')}><span className="tags"><StageTag p={p} lang={lang} /> <ActiveTag p={p} lang={lang} />{!['applied', 'rejected'].includes(p.stage) && <> <PaymentTag p={p} lang={lang} /></>}</span><details className="sure"><summary>{say('Change', 'تغيير')}</summary>{quick(p.id, p.active ? 'off' : 'on', p.active ? say('Deactivate', 'إيقاف') : say('Activate', 'تفعيل'))}{quick(p.id, p.payment === 'paid' ? 'due' : 'paid', p.payment === 'paid' ? say('Mark as not paid', 'سجّل أنه لم يدفع') : say('Mark as paid', 'سجّل أنه دفع'))}</details></td>
          <td data-l={say('Accreditation', 'الاعتماد')}>{p.accreditedUntil ? <>{p.accreditedOn && <span className="muted">{say('From ', 'من ')}{day(p.accreditedOn, lang)}<br /></span>}<span className={p.accreditedUntil <= soon ? 'late-date' : undefined}>{p.accreditedUntil < now ? say('Ended ', 'انتهى ') : say('Until ', 'حتى ')}{day(p.accreditedUntil, lang)}</span></> : <span className="muted">{say('Not set', 'غير محدد')}</span>}</td>
          <td data-l={say('Active courses', 'الدورات السارية')}><Link href={`/${lang}/staff/courses?provider=${p.id}`}>{courses}</Link></td><td data-l={say('Certificates', 'الشهادات')}><Link href={`/${lang}/staff/certificates?provider=${p.id}`}>{certs}</Link></td>
          <td data-l={say('Left to pay', 'المتبقي عليه')}>{owed?.length ? owed.map((o) => <Link key={o.c} className="late-date" href={`${path}/${p.id}#money`}><Amount p={Math.round(o.v * 100)} currency={o.c} lang={lang} /></Link>) : <span className="muted">{say('Nothing', 'لا شيء')}</span>}</td>
          <td data-l={say('Responsible', 'المسؤول')}>{p.ownerId ? <bdi>{staff.find((x) => x.id === p.ownerId)?.name}</bdi> : <Link href={`${path}/${p.id}#referral`}>{say('Choose', 'اختيار')}</Link>}</td></tr>)}</tbody>
      </table></div>}
      <Pages lang={lang} path={path} query={{ ...f, sort }} page={page} total={all.n} />
      <div className="group" id="add" style={{ marginTop: '2.5rem' }}><div className="stack"><h2>{say('Add a provider', 'إضافة مزوّد')}</h2><p className="muted">{say('Next, you can set the status, open a sign-in account and add courses.', 'بعدها تحدد الحالة، وتفتح له حساب دخول، وتضيف دوراته.')}</p></div><ProviderForm lang={lang} /></div>
    </div></section>
  );
}
