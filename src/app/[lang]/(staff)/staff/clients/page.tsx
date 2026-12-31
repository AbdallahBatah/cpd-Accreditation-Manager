import { and, count, desc, eq, ilike, isNotNull, isNull, or } from 'drizzle-orm';
import { countryName, countryOptions, isCountry } from '@/content/countries';
import { db } from '@/db';
import { memberships, organisations, orgKind, providerPayment, providers, providerStage, users } from '@/db/schema';
import Link from 'next/link';
import { inviteClient } from '@/actions/clients';
import { Filters, likeText, PER_PAGE, pageOf, Pages, pick } from '@/components/Filters';
import { InviteClientForm } from '@/components/InviteClientForm';
import { ActiveTag, PaymentTag, StageTag } from '@/components/ProviderParts';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { ownerChoices, staffList } from '@/lib/owners';
import { one, read, type PageParams } from '@/lib/page';
import { paymentText, stageText } from '@/lib/providers';
import { stamp } from '@/lib/stamp';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/clients');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const s = await searchParams;
  const { roles, user } = await requireStaff(lang, ['sales', 'finance', 'administration']);
  const f = { q: one(s.q).trim().slice(0, 80), access: one(s.access), stage: one(s.stage), active: one(s.active), payment: one(s.payment), owner: one(s.owner).slice(0, 60), kind: one(s.kind), country: one(s.country) }; const page = pageOf(one(s.page)); const path = `/${lang}/staff/clients`;
  const stage = pick(f.stage, providerStage.enumValues), payment = pick(f.payment, providerPayment.enumValues), kind = pick(f.kind, orgKind.enumValues);
  const where = and(
    f.q ? or(...[organisations.legalName, organisations.registrationNumber, users.name, users.email, providers.number].map((c) => ilike(c, likeText(f.q)))) : undefined,
    f.access === 'yes' ? and(eq(users.emailVerified, true), isNull(users.disabledAt)) : f.access === 'waiting' ? and(eq(users.emailVerified, false), isNull(users.disabledAt)) : f.access === 'removed' ? isNotNull(users.disabledAt) : undefined,
    stage && eq(providers.stage, stage), payment && eq(providers.payment, payment), kind && eq(organisations.kind, kind), f.active === 'yes' ? eq(providers.active, true) : f.active === 'no' ? eq(providers.active, false) : undefined,
    f.owner === 'none' ? isNull(providers.ownerId) : f.owner ? eq(providers.ownerId, f.owner === 'me' ? user.id : f.owner) : undefined, isCountry(f.country) ? eq(organisations.country, f.country) : undefined);
  const joined = memberships.organisationId;
  const [rows, [all], staff, places] = await Promise.all([
    db().select({ o: organisations, p: providers, name: users.name, email: users.email, confirmed: users.emailVerified, off: users.disabledAt }).from(organisations)
      .innerJoin(memberships, and(eq(joined, organisations.id), eq(memberships.role, 'owner'), isNull(memberships.revokedAt))).innerJoin(users, eq(users.id, memberships.userId)).leftJoin(providers, eq(providers.organisationId, organisations.id))
      .where(where).orderBy(desc(organisations.createdAt), desc(organisations.id)).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db().select({ n: count() }).from(organisations).innerJoin(memberships, and(eq(joined, organisations.id), eq(memberships.role, 'owner'), isNull(memberships.revokedAt))).innerJoin(users, eq(users.id, memberships.userId)).leftJoin(providers, eq(providers.organisationId, organisations.id)).where(where),
    staffList(), db().selectDistinct({ c: organisations.country }).from(organisations),
  ]);
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Client accounts', 'حسابات العملاء')}</h1>
      <p style={{ marginBottom: '1.6rem' }}>{say('Having an account does not mean being accredited.', 'وجود حساب لا يعني الحصول على الاعتماد.')} {roles.includes('administration') && <a href="#invite">{say('Invite a client', 'دعوة عميل')}</a>}</p>
      <Filters lang={lang} path={path} items={[
        { name: 'q', label: say('Name, email or number', 'الاسم أو البريد أو الرقم'), value: f.q },
        { name: 'access', label: say('Invitation', 'الدعوة'), value: f.access, options: [['yes', say('Accepted', 'قُبلت')], ['waiting', say('Not accepted yet', 'لم تُقبل بعد')], ['removed', say('Access removed', 'أُلغي الوصول')]] },
        { name: 'stage', label: say('Stage', 'المرحلة'), value: stage ?? '', options: providerStage.enumValues.map((v) => [v, stageText[v][lang]]) },
        { name: 'active', label: say('Account', 'الحساب'), value: f.active, options: [['yes', say('Active', 'نشط')], ['no', say('Not active', 'غير نشط')]] },
        { name: 'payment', label: say('Payment', 'الدفع'), value: payment ?? '', options: providerPayment.enumValues.map((v) => [v, paymentText[v][lang]]) },
        { name: 'owner', label: say('Responsible staff', 'الموظف المسؤول'), value: f.owner, options: [['me', say('Me', 'أنا')], ['none', say('Nobody', 'لا أحد')], ...ownerChoices(staff, f.owner)] },
        { name: 'kind', label: say('Type', 'النوع'), value: kind ?? '', options: [['organisation', say('Organisation', 'مؤسسة')], ['individual', say('Individual', 'فرد')]] },
        { name: 'country', label: say('Country', 'البلد'), value: f.country, options: places.map(({ c }): [string, string] => [c, isCountry(c) ? countryName(c, lang) : c]).sort((a, b) => a[1].localeCompare(b[1], lang)) },
      ]} />
      <p className="muted" role="status">{say(`Accounts found: ${all.n}`, `عدد الحسابات: ${all.n}`)}</p>
      {!rows.length ? <p>{say('Nothing matches.', 'لا توجد نتائج.')}</p> : (
        <div className="scroll" tabIndex={0} role="region" aria-label={say('Client accounts', 'حسابات العملاء')}><table>
          <thead><tr><th>{say('Client', 'العميل')}</th><th>{say('Status', 'الحالة')}</th><th>{say('Responsible', 'المسؤول')}</th><th>{say('Registration', 'التسجيل')}</th><th>{say('Owner', 'صاحب الحساب')}</th><th>{say('Email', 'البريد')}</th><th>{say('Opened', 'تاريخ الفتح')}</th></tr></thead>
          <tbody>{rows.map(({ o, p, name, email, confirmed, off }) => (
            <tr key={o.id}>
              <td><b><Link href={`/${lang}/staff/clients/${o.id}`}><bdi>{o.legalName}</bdi></Link></b><br /><span className="muted">{o.kind === 'organisation' ? say('Organisation', 'مؤسسة') : say('Individual', 'فرد')}, {countryName(o.country, lang)}</span></td>
              <td>{p && <span style={{ display: 'grid', gap: '.35rem', justifyItems: 'start' }}><StageTag p={p} lang={lang} /><ActiveTag p={p} lang={lang} />{!['applied', 'rejected'].includes(p.stage) && <PaymentTag p={p} lang={lang} />}</span>}</td>
              <td>{staff.find((x) => x.id === p?.ownerId)?.name ?? <span className="muted">{say('Nobody', 'لا أحد')}</span>}</td>
              <td>{o.registrationNumber ? <bdi>{o.registrationNumber}</bdi> : o.linkedin ? <a href={o.linkedin} target="_blank" rel="noreferrer nofollow">LinkedIn</a> : <><b>{say('Needs review', 'يحتاج مراجعة')}</b><br /><span dir="auto">{o.registrationException ?? o.linkedinException}</span></>}</td>
              <td><bdi>{name}</bdi></td>
              <td><bdi>{email}</bdi><br /><span className="muted">{off ? say('Access removed', 'أُلغي الوصول') : confirmed ? say('Confirmed', 'مؤكد') : say('Not confirmed', 'غير مؤكد')}</span></td>
              <td>{stamp(o.createdAt, lang)}</td>
            </tr>))}</tbody>
        </table></div>
      )}
      <Pages lang={lang} path={path} query={f} page={page} total={all.n} />
      {roles.includes('administration') && <div className="group" id="invite" style={{ marginTop: '2.5rem' }}><div className="stack"><h2>{say('Invite a client', 'دعوة عميل')}</h2><p className="muted">{say('They choose their own password and accept the terms when they open the link.', 'يختار العميل كلمة مروره ويوافق على الشروط عند فتح الرابط.')}</p></div>
        <InviteClientForm lang={lang} action={inviteClient.bind(null, lang)} countries={countryOptions(lang)} /></div>}
    </div></section>
  );
}
