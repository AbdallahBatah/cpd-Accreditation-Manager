import { and, asc, count, desc, eq, gte, ilike, isNotNull, isNull, lt, lte, or, sql } from 'drizzle-orm';
import Link from 'next/link';
import { quickStatus } from '@/actions/providers';
import { ActionForm } from '@/components/ActionForm';
import { Filters, likeText, PER_PAGE, pageOf, Pages, pick } from '@/components/Filters';
import { ActiveTag, PaymentTag, StageTag } from '@/components/ProviderParts';
import { ProviderForm } from '@/components/RecordForms';
import { day } from '@/components/RecordResult';
import { countryName, isCountry } from '@/content/countries';
import { db } from '@/db';
import { accreditationRecords, certificates, providerPayment, providers, providerStage } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { words } from '@/lib/form';
import { ownerChoices, staffList } from '@/lib/owners';
import { one, read, type PageParams } from '@/lib/page';
import { addDays, paymentText, stageText, today, RENEW_DAYS } from '@/lib/providers';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/providers');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const s = await searchParams;
  const { user } = await requireFull(lang);
  const f = { q: one(s.q).trim().slice(0, 80), stage: one(s.stage), active: one(s.active), payment: one(s.payment), country: one(s.country), ends: one(s.ends), owner: one(s.owner).slice(0, 60) }; const page = pageOf(one(s.page));
  const stage = pick(f.stage, providerStage.enumValues), payment = pick(f.payment, providerPayment.enumValues); const now = today(), soon = addDays(now, RENEW_DAYS);
  const where = and(
    f.q ? or(...[providers.name, providers.nameAr, providers.email, providers.contactName, providers.number].map((c) => ilike(c, likeText(f.q)))) : undefined,
    stage && eq(providers.stage, stage), payment && eq(providers.payment, payment), f.active === 'yes' ? eq(providers.active, true) : f.active === 'no' ? eq(providers.active, false) : undefined,
    f.owner === 'none' ? isNull(providers.ownerId) : f.owner ? eq(providers.ownerId, f.owner === 'me' ? user.id : f.owner) : undefined,
    isCountry(f.country) ? eq(providers.country, f.country) : undefined,
    f.ends === 'soon' ? and(gte(providers.accreditedUntil, now), lte(providers.accreditedUntil, soon)) : f.ends === 'past' ? lt(providers.accreditedUntil, now) : undefined);
  const [rows, [all], places, stages, staff] = await Promise.all([
    db().select({ p: providers,
      courses: sql<number>`(select count(*)::int from ${accreditationRecords} where ${accreditationRecords.providerId} = ${providers.id})`,
      certs: sql<number>`(select count(*)::int from ${certificates} where ${certificates.providerId} = ${providers.id})` }).from(providers).where(where).orderBy(desc(providers.createdAt), asc(providers.name)).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db().select({ n: count() }).from(providers).where(where),
    db().selectDistinct({ c: providers.country }).from(providers).where(isNotNull(providers.country)),
    db().select({ s: providers.stage, n: count() }).from(providers).groupBy(providers.stage), staffList(),
  ]);
  const path = `/${lang}/staff/providers`;
  const quick = (id: string, act: string, label: string) => <ActionForm compact action={quickStatus.bind(null, lang, id)} submit={label} busy="…" className="link-btn"><input type="hidden" name="do" value={act} /></ActionForm>;
  return (
    <section className="band sheet"><div className="wrap">
      <div className="title-line"><h1 className="acct-title">{say('Providers', 'المزوّدون')}</h1><a className="btn" href="#add">{say('Add a provider', 'إضافة مزوّد')}</a></div>
      <nav className="tabs" aria-label={say('Stages', 'المراحل')}><ul>{[['', say('All', 'الكل'), stages.reduce((n, x) => n + x.n, 0)] as const, ...providerStage.enumValues.map((v) => [v, stageText[v][lang], stages.find((x) => x.s === v)?.n ?? 0] as const)].map(([v, l, n]) => <li key={v}><Link href={v ? `${path}?stage=${v}` : path} aria-current={(stage ?? '') === v ? 'true' : undefined}>{l} <b>{n}</b></Link></li>)}</ul></nav>
      <Filters lang={lang} path={path} items={[
        { name: 'q', label: say('Name, email or number', 'الاسم أو البريد أو الرقم'), value: f.q },
        { name: 'stage', label: say('Stage', 'المرحلة'), value: stage ?? '', options: providerStage.enumValues.map((v) => [v, stageText[v][lang]]) },
        { name: 'active', label: say('Account', 'الحساب'), value: f.active, options: [['yes', say('Active', 'نشط')], ['no', say('Not active', 'غير نشط')]] },
        { name: 'payment', label: say('Payment', 'الدفع'), value: payment ?? '', options: providerPayment.enumValues.map((v) => [v, paymentText[v][lang]]) },
        { name: 'ends', label: say('Accreditation', 'الاعتماد'), value: f.ends, options: [['soon', say('Ends within 90 days', 'ينتهي خلال 90 يوماً')], ['past', say('Has ended', 'انتهى')]] },
        { name: 'owner', label: say('Responsible staff', 'الموظف المسؤول'), value: f.owner, options: [['me', say('Me', 'أنا')], ['none', say('Nobody', 'لا أحد')], ...ownerChoices(staff, f.owner)] },
        { name: 'country', label: say('Country', 'البلد'), value: f.country, options: places.map(({ c }): [string, string] => [c, isCountry(c) ? countryName(c, lang) : c]).sort((a, b) => a[1].localeCompare(b[1], lang)) },
      ]} />
      <p className="muted" role="status">{say(`Providers found: ${all.n}`, `عدد المزوّدين: ${all.n}`)}</p>
      {!rows.length ? <p style={{ marginTop: '1rem' }}>{say('Nobody here yet.', 'لا يوجد أحد هنا.')}</p> : <div className="scroll" tabIndex={0} role="region" aria-label={say('Providers', 'المزوّدون')}><table>
        <thead><tr><th>{say('Provider', 'المزوّد')}</th><th>{say('Stage', 'المرحلة')}</th><th>{say('Account', 'الحساب')}</th><th>{say('Payment', 'الدفع')}</th><th>{say('Courses', 'الدورات')}</th><th>{say('Certificates', 'الشهادات')}</th></tr></thead>
        <tbody>{rows.map(({ p, courses, certs }) => <tr key={p.id}>
          <td><b><Link href={`${path}/${p.id}`}><bdi>{(lang === 'ar' && p.nameAr) || p.name}</bdi></Link></b><br /><span className="muted">{p.kind === 'individual' ? say('Trainer', 'مدرّب') : say('Organisation', 'مؤسسة')}, {isCountry(p.country) ? countryName(p.country, lang) : p.country}{p.number && <><br /><bdi>{p.number}</bdi></>}{p.ownerId && <><br />{say('Responsible: ', 'المسؤول: ')}<bdi>{staff.find((x) => x.id === p.ownerId)?.name}</bdi></>}</span></td>
          <td><StageTag p={p} lang={lang} />{p.accreditedUntil && <><br /><span className="muted">{p.accreditedUntil < now ? say('Ended ', 'انتهى ') : say('Until ', 'حتى ')}{day(p.accreditedUntil, lang)}</span></>}</td>
          <td><ActiveTag p={p} lang={lang} />{quick(p.id, p.active ? 'off' : 'on', p.active ? say('Deactivate', 'إيقاف') : say('Activate', 'تفعيل'))}</td>
          <td><PaymentTag p={p} lang={lang} />{quick(p.id, p.payment === 'paid' ? 'due' : 'paid', p.payment === 'paid' ? say('Mark as not paid', 'سجّل أنه لم يدفع') : say('Mark as paid', 'سجّل أنه دفع'))}</td>
          <td><Link href={`/${lang}/staff/courses?provider=${p.id}`}>{courses}</Link></td><td><Link href={`/${lang}/staff/certificates?provider=${p.id}`}>{certs}</Link></td></tr>)}</tbody>
      </table></div>}
      <Pages lang={lang} path={path} query={f} page={page} total={all.n} />
      <div className="group" id="add" style={{ marginTop: '2.5rem' }}><div className="stack"><h2>{say('Add a provider', 'إضافة مزوّد')}</h2><p className="muted">{say('Next, you can set the status, open a sign-in account and add courses.', 'بعدها تحدد الحالة، وتفتح له حساب دخول، وتضيف دوراته.')}</p></div><ProviderForm lang={lang} /></div>
    </div></section>
  );
}
