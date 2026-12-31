import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { addMember, changeMember, saveOrganisation } from '@/actions/clients';
import { ActionForm, AreaField, Field, SelectField } from '@/components/ActionForm';
import { StatusTag } from '@/components/ApplicationParts';
import { countryOptions } from '@/content/countries';
import { db } from '@/db';
import { applications, clientRole, memberships, organisations, users } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { isId } from '@/lib/applications';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { stamp } from '@/lib/stamp';
import { StageTag } from '@/components/ProviderParts';
import { providerOf } from '@/lib/providers';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/clients');
export default async function Page({ params }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const { id } = await params; const say = words(lang);
  const { roles, full } = await requireStaff(lang, ['sales', 'finance', 'administration']);
  const [org] = isId(id) ? await db().select().from(organisations).where(eq(organisations.id, id)) : [];
  if (!org) notFound();
  const provider = full ? await providerOf(id) : null;
  const manage = roles.includes('administration'); const company = org.kind === 'organisation'; const optional = say('(optional)', '(اختياري)');
  const people = await db().select({ u: users, m: memberships }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(and(eq(memberships.organisationId, id), isNull(memberships.revokedAt))).orderBy(asc(memberships.createdAt));
  const sent = (await db().select().from(applications).where(eq(applications.organisationId, id)).orderBy(desc(applications.createdAt)).limit(50)).filter((a) => a.status !== 'draft');
  const names: Record<string, string> = { owner: say('Account owner', 'صاحب الحساب'), editor: say('Prepares applications', 'يجهّز الطلبات'), finance: say('Sees progress and fees only', 'يرى التقدم والرسوم فقط'), reader: say('Can only read', 'اطلاع فقط') };
  const choices = clientRole.enumValues.filter((r) => r !== 'owner').map((r): [string, string] => [r, names[r]]);
  const act = (userId: string, what: string, label: string) => <ActionForm compact lang={lang} action={changeMember.bind(null, lang, id, userId)} submit={label} busy="…" className="link-btn"><input type="hidden" name="do" value={what} /></ActionForm>;
  return (
    <section className="band sheet"><div className="wrap">
      <p><Link href={`/${lang}/staff/clients`}>{say('All client accounts', 'كل حسابات العملاء')}</Link></p>
      <h1 className="acct-title"><bdi>{org.legalName}</bdi></h1>
      <p className="muted">{company ? say('Organisation', 'مؤسسة') : say('Individual', 'فرد')}. {say('Opened ', 'فُتح في ')}{stamp(org.createdAt, lang)}</p>
      {provider && <p style={{ marginBottom: '1.6rem' }}><StageTag p={provider} lang={lang} /> <Link href={`/${lang}/staff/providers/${provider.id}`}>{say('Status, courses and certificates', 'الحالة والدورات والشهادات')}</Link></p>}
      {people.map(({ u, m }) => (
        <article className="group" key={u.id}>
          <div className="stack"><h2><bdi>{u.name}</bdi></h2><p><bdi>{u.email}</bdi></p><p className="muted">{names[m.role]}{m.jobTitle && <>, <bdi>{m.jobTitle}</bdi></>}<br />{u.disabledAt ? say('Access removed', 'أُلغي الوصول') : u.emailVerified ? say('Active', 'نشط') : say('Has not opened the account yet', 'لم يفعّل الحساب بعد')}</p></div>
          {manage ? <div className="stack">
            {m.role !== 'owner' && !u.disabledAt && <ActionForm compact action={changeMember.bind(null, lang, id, u.id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><input type="hidden" name="do" value="role" /><SelectField name="role" id={`role-${u.id}`} label={say('What they can do', 'الصلاحية')} options={choices} defaultValue={m.role} /></ActionForm>}
            <div className="quiet-actions">
              {!u.disabledAt && (u.emailVerified ? act(u.id, 'reset', say('Password reset link', 'رابط كلمة مرور جديدة')) : act(u.id, 'invite', say('New invitation link', 'رابط دعوة جديد')))}
              {u.disabledAt ? act(u.id, 'enable', say('Give access back', 'إعادة الوصول')) : act(u.id, 'disable', say('Remove access', 'إلغاء الوصول'))}
            </div></div> : <span />}
        </article>
      ))}
      {manage && company && <div className="group"><h2>{say('Add a colleague', 'إضافة زميل')}</h2>
        <ActionForm lang={lang} action={addMember.bind(null, lang, id)} submit={say('Make invitation link', 'أنشئ رابط الدعوة')} busy={say('Working', 'جارٍ الإنشاء')} resetOnOk>
          <div className="pair"><Field name="name" label={say('Full name', 'الاسم الكامل')} maxLength={120} dir="auto" autoComplete="off" /><Field name="email" type="email" label={say('Email', 'البريد الإلكتروني')} maxLength={200} dir="ltr" autoComplete="off" /></div>
          <div className="pair"><SelectField name="role" label={say('What they can do', 'الصلاحية')} options={choices} defaultValue="editor" /><SelectField name="language" label={say('Language of the invitation', 'لغة الدعوة')} options={[['en', 'English'], ['ar', 'العربية']]} defaultValue={lang} /></div>
          <Field name="jobTitle" label={say('Role in the organisation', 'الصفة في المؤسسة')} optional={optional} maxLength={120} dir="auto" autoComplete="off" />
        </ActionForm></div>}
      {manage && <div className="group"><h2>{say('Details', 'البيانات')}</h2>
        <ActionForm action={saveOrganisation.bind(null, lang, id)} submit={say('Save details', 'حفظ البيانات')} busy="…" className="btn line">
          <Field name="legalName" label={company ? say('Registered legal name', 'الاسم القانوني المسجل') : say('Full legal name', 'الاسم القانوني الكامل')} defaultValue={org.legalName} maxLength={200} dir="auto" />
          <div className="pair"><SelectField name="country" label={say('Country', 'البلد')} options={countryOptions(lang)} defaultValue={org.country} />{company && <Field name="registrationNumber" label={say('Registration number', 'رقم التسجيل')} optional={optional} defaultValue={org.registrationNumber ?? ''} maxLength={60} dir="ltr" />}</div>
          <div className="pair"><Field name="phone" label={say('Phone', 'الهاتف')} optional={optional} defaultValue={org.phone ?? ''} maxLength={40} dir="ltr" /><Field name="website" label={say('Website', 'الموقع الإلكتروني')} optional={optional} defaultValue={org.website ?? ''} maxLength={300} dir="ltr" /></div>
          <AreaField name="address" label={say('Address', 'العنوان')} optional={optional} defaultValue={org.address ?? ''} maxLength={400} rows={2} />
        </ActionForm></div>}
      <div className="group"><h2>{say('Applications', 'الطلبات')}</h2>{sent.length ? <ul className="plain-list">{sent.map((a) => <li key={a.id}><Link href={`/${lang}/staff/applications/${a.id}`}>{a.number}</Link> <StatusTag status={a.status} lang={lang} /></li>)}</ul> : <p>{say('None sent yet.', 'لم يُرسل أي طلب بعد.')}</p>}</div>
    </div></section>
  );
}
