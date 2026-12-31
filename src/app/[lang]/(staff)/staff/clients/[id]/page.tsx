import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { saveOrganisation } from '@/actions/clients';
import { setOwner } from '@/actions/owners';
import { ActionForm, AreaField, Field, SelectField } from '@/components/ActionForm';
import { StatusTag } from '@/components/ApplicationParts';
import { countryOptions } from '@/content/countries';
import { db } from '@/db';
import { applications, memberships, organisations, users } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { isId } from '@/lib/applications';
import { Desk } from '@/components/LeadParts';
import { ownerChoices, staffList } from '@/lib/owners';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { stamp } from '@/lib/stamp';
import { People } from '@/components/People';
import { ActiveTag, PaymentTag, StageTag } from '@/components/ProviderParts';
import { providerOf } from '@/lib/providers';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/clients');
export default async function Page({ params }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const { id } = await params; const say = words(lang);
  const me = await requireStaff(lang, ['sales', 'finance', 'administration']); const { roles, full } = me;
  const [org] = isId(id) ? await db().select().from(organisations).where(eq(organisations.id, id)) : [];
  if (!org) notFound();
  const provider = await providerOf(id); const staff = await staffList();
  const manage = roles.includes('administration'); const company = org.kind === 'organisation'; const optional = say('(optional)', '(اختياري)');
  const people = await db().select({ u: users, m: memberships }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(and(eq(memberships.organisationId, id), isNull(memberships.revokedAt))).orderBy(asc(memberships.createdAt));
  const sent = (await db().select().from(applications).where(eq(applications.organisationId, id)).orderBy(desc(applications.createdAt)).limit(50)).filter((a) => a.status !== 'draft');
  return (
    <section className="band sheet"><div className="wrap">
      <p><Link href={`/${lang}/staff/clients`}>{say('All client accounts', 'كل حسابات العملاء')}</Link></p>
      <h1 className="acct-title"><bdi>{org.legalName}</bdi></h1>
      <p className="muted">{company ? say('Organisation', 'مؤسسة') : say('Individual', 'فرد')}. {say('Opened ', 'فُتح في ')}{stamp(org.createdAt, lang)}</p>
      {provider && <p style={{ marginBottom: '1.6rem' }}><StageTag p={provider} lang={lang} /> <ActiveTag p={provider} lang={lang} /> {!['applied', 'rejected'].includes(provider.stage) && <PaymentTag p={provider} lang={lang} />} {full && <Link href={`/${lang}/staff/providers/${provider.id}`}>{say('Company file: status, courses, certificates and money', 'ملف الشركة: الحالة والدورات والشهادات والمالية')}</Link>}</p>}
      {provider && <div className="group" id="responsible"><div className="stack"><h2>{say('Responsible staff member', 'الموظف المسؤول')}</h2></div>{manage ? <ActionForm action={setOwner.bind(null, lang, provider.id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><SelectField name="owner" label={say('Who looks after this client?', 'من يتابع هذا العميل؟')} empty={say('Nobody', 'لا أحد')} options={ownerChoices(staff, provider.ownerId)} defaultValue={provider.ownerId ?? ''} /></ActionForm> : <p>{staff.find((x) => x.id === provider.ownerId)?.name ?? say('Nobody', 'لا أحد')}</p>}</div>}
      <People lang={lang} orgId={id} people={people} manage={manage} />
      {manage && <div className="group"><h2>{say('Details', 'البيانات')}</h2>
        <ActionForm action={saveOrganisation.bind(null, lang, id)} submit={say('Save details', 'حفظ البيانات')} busy="…" className="btn line">
          <Field name="legalName" label={company ? say('Registered legal name', 'الاسم القانوني المسجل') : say('Full legal name', 'الاسم القانوني الكامل')} defaultValue={org.legalName} maxLength={200} dir="auto" />
          <div className="pair"><SelectField name="country" label={say('Country', 'البلد')} options={countryOptions(lang)} defaultValue={org.country} />{company && <Field name="registrationNumber" label={say('Registration number', 'رقم التسجيل')} optional={optional} defaultValue={org.registrationNumber ?? ''} maxLength={60} dir="ltr" />}</div>
          <div className="pair"><Field name="phone" label={say('Phone', 'الهاتف')} optional={optional} defaultValue={org.phone ?? ''} maxLength={40} dir="ltr" /><Field name="website" label={say('Website', 'الموقع الإلكتروني')} optional={optional} defaultValue={org.website ?? ''} maxLength={300} dir="ltr" /></div>
          <AreaField name="address" label={say('Address', 'العنوان')} optional={optional} defaultValue={org.address ?? ''} maxLength={400} rows={2} />
        </ActionForm></div>}
      {provider && <Desk lang={lang} me={me} about={{ provider: provider.id }} />}
      <div className="group"><h2>{say('Applications', 'الطلبات')}</h2>{sent.length ? <ul className="plain-list">{sent.map((a) => <li key={a.id}><Link href={`/${lang}/staff/applications/${a.id}`}>{a.number}</Link> <StatusTag status={a.status} lang={lang} /></li>)}</ul> : <p>{say('None sent yet.', 'لم يُرسل أي طلب بعد.')}</p>}</div>
    </div></section>
  );
}
