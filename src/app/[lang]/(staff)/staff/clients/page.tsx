import { and, desc, eq, isNull } from 'drizzle-orm';
import { countryName, countryOptions } from '@/content/countries';
import { db } from '@/db';
import { memberships, organisations, users } from '@/db/schema';
import Link from 'next/link';
import { inviteClient } from '@/actions/clients';
import { InviteClientForm } from '@/components/InviteClientForm';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { stamp } from '@/lib/stamp';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/clients');
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { roles } = await requireStaff(lang, ['sales', 'finance', 'administration']);
  const rows = await db().select({ o: organisations, name: users.name, email: users.email, confirmed: users.emailVerified, off: users.disabledAt }).from(organisations)
    .innerJoin(memberships, and(eq(memberships.organisationId, organisations.id), eq(memberships.role, 'owner'), isNull(memberships.revokedAt)))
    .innerJoin(users, eq(users.id, memberships.userId)).orderBy(desc(organisations.createdAt)).limit(200);
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Client accounts', 'حسابات العملاء')}</h1>
      <p style={{ marginBottom: '1.6rem' }}>{say('Having an account does not mean being accredited.', 'وجود حساب لا يعني الحصول على الاعتماد.')} {roles.includes('administration') && <a href="#invite">{say('Invite a client', 'دعوة عميل')}</a>}</p>
      {!rows.length ? <p>{say('No accounts yet.', 'لا توجد حسابات بعد.')}</p> : (
        <div className="scroll" tabIndex={0} role="region" aria-label={say('Client accounts', 'حسابات العملاء')}><table>
          <thead><tr><th>{say('Client', 'العميل')}</th><th>{say('Country', 'البلد')}</th><th>{say('Registration', 'التسجيل')}</th><th>{say('Owner', 'صاحب الحساب')}</th><th>{say('Email', 'البريد')}</th><th>{say('Opened', 'تاريخ الفتح')}</th></tr></thead>
          <tbody>{rows.map(({ o, name, email, confirmed, off }) => (
            <tr key={o.id}>
              <td><b><Link href={`/${lang}/staff/clients/${o.id}`}><bdi>{o.legalName}</bdi></Link></b><br /><span className="muted">{o.kind === 'organisation' ? say('Organisation', 'مؤسسة') : say('Individual', 'فرد')}</span></td>
              <td>{countryName(o.country, lang)}</td>
              <td>{o.registrationNumber ? <bdi>{o.registrationNumber}</bdi> : o.linkedin ? <a href={o.linkedin} target="_blank" rel="noreferrer nofollow">LinkedIn</a> : <><b>{say('Needs review', 'يحتاج مراجعة')}</b><br /><span dir="auto">{o.registrationException ?? o.linkedinException}</span></>}</td>
              <td><bdi>{name}</bdi></td>
              <td><bdi>{email}</bdi><br /><span className="muted">{off ? say('Access removed', 'أُلغي الوصول') : confirmed ? say('Confirmed', 'مؤكد') : say('Not confirmed', 'غير مؤكد')}</span></td>
              <td>{stamp(o.createdAt, lang)}</td>
            </tr>))}</tbody>
        </table></div>
      )}
      {roles.includes('administration') && <div className="group" id="invite" style={{ marginTop: '2.5rem' }}><div className="stack"><h2>{say('Invite a client', 'دعوة عميل')}</h2><p className="muted">{say('They choose their own password and accept the terms when they open the link.', 'يختار العميل كلمة مروره ويوافق على الشروط عند فتح الرابط.')}</p></div>
        <InviteClientForm lang={lang} action={inviteClient.bind(null, lang)} countries={countryOptions(lang)} /></div>}
    </div></section>
  );
}
