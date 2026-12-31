import { randomUUID } from 'node:crypto';
import { and, asc, count, desc, eq, isNull } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { markRewarded, setOwner, setReferrer } from '@/actions/owners';
import { decideLogo, editFile, markPaid, openAccount, quickStatus, removeFile, saveStatus } from '@/actions/providers';
import { removeProvider } from '@/actions/records';
import { chargeUse, saveLimits, savePlan } from '@/actions/rules';
import { saveOne } from '@/actions/provider-field';
import { CourseTable, Numbers } from '@/components/Account';
import { EditRow } from '@/components/EditRow';
import { Tabs } from '@/components/Tabs';
import { ActionForm, AreaField, Field, SelectField, Tick } from '@/components/ActionForm';
import { StatusTag } from '@/components/ApplicationParts';
import { People } from '@/components/People';
import { CopyLink } from '@/components/CopyLink';
import { Amount, MoneyFile } from '@/components/Money';
import { CertificateTable, CompanyHead, UploadForm, UploadNote, Signatures } from '@/components/ProviderParts';
import { ProviderForm } from '@/components/RecordForms';
import { day } from '@/components/RecordResult';
import { countryName, countryOptions, isCountry } from '@/content/countries';
import { db } from '@/db';
import { accreditationRecords, applications, certificates, memberships, packages, chargeBasis, providerFiles, providers, providerStage, users } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { isId } from '@/lib/applications';
import { ACCEPT, fileSize } from '@/lib/file-types';
import { signaturesOf } from '@/lib/certificate-extras';
import { words } from '@/lib/form';
import { currencies, money, moneyOf, pence } from '@/lib/money';
import { ownerChoices, staffList } from '@/lib/owners';
import { referralCode } from '@/lib/referrals';
import { site } from '@/lib/site';
import { one, read, type PageParams } from '@/lib/page';
import { addDays, issueBlock, nameLetters, stageText, today, RENEW_DAYS } from '@/lib/providers';
import { basisOf, basisText, planFacts, toCharge, unitText } from '@/lib/charging';
import { Desk } from '@/components/LeadParts';
import { ExportLinks } from '@/components/ExportLinks';
import { Rows } from '@/components/ui';
import { providerPath } from '@/lib/public-pages';
import { currentStatus } from '@/lib/records';
import { staffTitle } from '@/lib/staff-pages';
import { stamp } from '@/lib/stamp';

export const generateMetadata = staffTitle('/providers');
export default async function Page({ params, searchParams }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const { id } = await params; const say = words(lang); const s = await searchParams;
  const me = await requireFull(lang);
  const [p] = isId(id) ? await db().select().from(providers).where(eq(providers.id, id)) : [];
  if (!p) notFound();
  const [courses, certs, [total], [unpaid], files, people, apps, staff, sent, others, code] = await Promise.all([
    db().select().from(accreditationRecords).where(eq(accreditationRecords.providerId, id)).orderBy(desc(accreditationRecords.createdAt)),
    db().select().from(certificates).where(eq(certificates.providerId, id)).orderBy(desc(certificates.createdAt)).limit(5),
    db().select({ n: count() }).from(certificates).where(eq(certificates.providerId, id)),
    db().select({ n: count() }).from(certificates).where(and(eq(certificates.providerId, id), eq(certificates.paid, false))),
    db().select().from(providerFiles).where(eq(providerFiles.providerId, id)).orderBy(desc(providerFiles.createdAt)),
    p.organisationId ? db().select({ u: users, m: memberships }).from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(and(eq(memberships.organisationId, p.organisationId), isNull(memberships.revokedAt))).orderBy(asc(memberships.createdAt)) : [],
    p.organisationId ? db().select().from(applications).where(eq(applications.organisationId, p.organisationId)).orderBy(desc(applications.createdAt)) : [],
    staffList(), db().select().from(providers).where(eq(providers.referredBy, id)).orderBy(desc(providers.createdAt)), db().select({ id: providers.id, name: providers.name, nameAr: providers.nameAr }).from(providers).orderBy(asc(providers.name)), referralCode(p),
  ]);
  const [offers, plan, use] = await Promise.all([db().select().from(packages).where(isNull(packages.removedAt)).orderBy(asc(packages.createdAt)), planFacts(p, lang), toCharge(p)]);
  const editing = (f: (typeof files)[number]) => <details className="sure"><summary>{say('Edit', 'تعديل')}</summary><ActionForm compact action={editFile.bind(null, lang, f.id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><Field name="title" id={`t-${f.id}`} label={say('Title', 'العنوان')} defaultValue={f.title} maxLength={200} dir="auto" />{f.kind === 'file' && <Tick name="shared" defaultChecked={f.shared}>{say('Show it to the company in its account', 'إظهاره للشركة في حسابها')}</Tick>}</ActionForm></details>;
  const invited = people.length > 0 && people.every(({ u }) => !u.emailVerified && !u.disabledAt);
  const block = issueBlock(p); const agreements = files.filter((f) => f.kind === 'agreement'); const papers = files.filter((f) => f.kind === 'file'); const logo = files.find((f) => f.kind === 'logo' && f.approved), waiting = files.find((f) => f.kind === 'logo' && !f.approved); const path = `/${lang}/staff`;
  const ending = p.stage === 'accredited' && p.accreditedUntil && p.accreditedUntil <= addDays(today(), RENEW_DAYS);
  const journey = [
    { at: p.createdAt, text: say('Added to the list', 'أُضيف إلى القائمة') }, ...(p.accreditedOn ? [{ at: new Date(p.accreditedOn), text: say('Accredited', 'حصل على الاعتماد') }] : []),
    ...apps.map((a) => ({ at: a.createdAt, text: say(`Application ${a.number}`, `الطلب ${a.number}`) })), ...courses.map((c) => ({ at: c.createdAt, text: say(`Course added: ${c.title}`, `أُضيفت دورة: ${c.title}`) })), ...agreements.map((a) => ({ at: a.createdAt, text: say(`Agreement: ${a.title}`, `اتفاقية: ${a.title}`) })),
  ].sort((a, b) => +b.at - +a.at).slice(0, 20);
  const cash = await moneyOf(p.id); const live = courses.filter((c) => currentStatus(c.status, c.expiresOn) === 'active'); const perCourse = await db().select({ id: certificates.recordId, n: count() }).from(certificates).where(eq(certificates.providerId, id)).groupBy(certificates.recordId);
  const row = (what: string, label: string, value: React.ReactNode, now: string, field: React.ReactNode) => <EditRow key={what} lang={lang} label={label} value={value} now={now} action={saveOne.bind(null, lang, id, what)}>{field}</EditRow>;
  const input = (name: string, label: string, value: string | null, more: { type?: string; dir?: string; maxLength?: number } = {}) => <Field id={`e-${name}`} name={name} label={label} defaultValue={value ?? ''} maxLength={200} dir="auto" autoComplete="off" {...more} />;
  const logoAct = (fid: string, what: string, label: string) => <ActionForm compact action={decideLogo.bind(null, lang, fid)} submit={label} busy="…" className={what === 'approve' ? 'btn line' : 'link-btn'}><input type="hidden" name="do" value={what} /></ActionForm>;
  // eslint-disable-next-line @next/next/no-img-element
  const picture = (fid: string) => <img className="their-logo" src={`/api/provider-files/${fid}`} alt={say(`Logo of ${p.name}`, `شعار ${p.name}`)} />;
  return (
    <section className="band sheet"><div className="wrap">
      <p><Link href={`${path}/providers`}>{say('All providers', 'كل المزوّدين')}</Link></p>
      <CompanyHead p={p} lang={lang} logo={logo?.id} title={[p.kind === 'individual' ? say('Trainer', 'مدرّب') : say('Organisation', 'مؤسسة'), isCountry(p.country) ? countryName(p.country, lang) : p.country, p.contactName].filter(Boolean).join(say(', ', '، '))}>
        <p className="contact">{p.email && <a href={`mailto:${p.email}`}><bdi>{p.email}</bdi></a>}{p.phone && <a href={`tel:${p.phone.replace(/[^+\d]/g, '')}`}><bdi>{p.phone}</bdi></a>}{p.website && <a href={p.website} target="_blank" rel="noreferrer"><bdi>{new URL(p.website).host}</bdi></a>}</p></CompanyHead>
      <ExportLinks lang={lang} list="company" query={{ provider: id }} />
      <Tabs label={say('Company file', 'ملف الشركة')} tabs={[
        { id: 'overview', text: say('Overview', 'نظرة عامة'), body: <>
      {one(s.done) === 'added' && <p className="notice good" role="status">{say('Added. Set the status below, then open an account and add courses.', 'أُضيف المزوّد. حدد حالته أدناه، ثم افتح له حساباً وأضف دوراته.')}</p>}
      <p className={`notice ${block ? '' : 'good'}`}>{block ? <><b>{say('Cannot issue certificates now. ', 'لا يستطيع إصدار الشهادات الآن. ')}</b>{block[lang]}</> : say('Can issue certificates for the current courses below.', 'يستطيع إصدار الشهادات للدورات السارية أدناه.')}</p>
      {ending && <div className="notice bad"><p>{p.accreditedUntil! < today() ? say('The accreditation ended on ', 'انتهى الاعتماد في ') : say('The accreditation ends on ', 'ينتهي الاعتماد في ')}{day(p.accreditedUntil!, lang)}.</p><ActionForm compact action={quickStatus.bind(null, lang, id)} submit={say('Renew for one year', 'تجديد لمدة سنة')} busy="…" className="btn line"><input type="hidden" name="do" value="renew" /></ActionForm></div>}

      <Numbers items={[
        { text: say('Active courses', 'الدورات السارية'), n: live.length, note: live.length < courses.length && say(`${courses.length} in all`, `من ${courses.length}`), href: '#courses' }, { text: say('Certificates', 'الشهادات'), n: total.n, note: unpaid.n > 0 && say(`${unpaid.n} not paid`, `غير مدفوعة: ${unpaid.n}`), href: '#certificates' },
        ...(cash.balances.length ? cash.balances : [{ currency: 'GBP', paid: 0, owed: 0, late: 0 }]).flatMap((b) => [{ text: say('Paid', 'المدفوع'), n: <Amount p={b.paid} currency={b.currency} lang={lang} />, href: '#payments' }, { text: b.owed < 0 ? say('In credit', 'رصيد زائد') : say('Left to pay', 'المتبقي عليه'), n: <Amount p={Math.abs(b.owed)} currency={b.currency} lang={lang} />, note: b.late > 0 && <>{say('Overdue: ', 'متأخر: ')}<Amount p={b.late} currency={b.currency} lang={lang} /></>, href: '#statement', bad: b.owed > 0 }]),
      ]} />
      <p className="actions"><a className="btn" href="#pay">{say('Record a payment', 'تسجيل دفعة')}</a><a className="btn line" href="#amount">{say('Add an amount', 'إضافة مبلغ')}</a><a className="btn line" href="#bill">{say('New invoice', 'فاتورة جديدة')}</a>{!block && live.length > 0 && <Link className="btn line" href={`${path}/certificates/issue?course=${live[0].id}`}>{say('Issue certificates', 'إصدار شهادات')}</Link>}<Link className="btn line" href={`${path}/messages?c=${id}`}>{say('Messages', 'المحادثة')}</Link></p>
      <div className="block" id="courses"><div className="title-line"><h2>{say('Courses', 'الدورات')}</h2><Link className="btn line" href={`${path}/courses?provider=${id}#add`}>{say('Add a course', 'إضافة دورة')}</Link></div>
        {courses.length ? <CourseTable lang={lang} rows={courses} counts={new Map(perCourse.map((x) => [x.id, x.n]))} href={(c) => `${path}/courses/${c.id}`} issue={(c) => (['active', 'expired'].includes(currentStatus(c.status, c.expiresOn)) ? `${path}/certificates/issue?course=${c.id}` : null)} /> : <p>{say('No courses yet.', 'لا توجد دورات بعد.')}</p>}</div>
      <div className="edit-pair">
        <div id="status"><h2>{say('Status', 'الحالة')}</h2><p className="muted">{say('To issue certificates, a provider must be accredited, active, paid and within its dates.', 'لإصدار الشهادات يجب أن يكون المزوّد معتمداً ونشطاً ودافعاً، وضمن مدة اعتماده.')}</p>
          {row('stage', say('Stage', 'المرحلة'), stageText[p.stage][lang], p.stage, <SelectField id="e-stage" name="stage" label={say('Stage', 'المرحلة')} options={providerStage.enumValues.map((v) => [v, stageText[v][lang]])} defaultValue={p.stage} />)}
          {row('active', say('Account', 'الحساب'), p.active ? say('Active', 'نشط') : say('Not active', 'غير نشط'), String(p.active), <SelectField id="e-active" name="active" label={say('Account', 'الحساب')} options={[['yes', say('Active', 'نشط')], ['no', say('Not active', 'غير نشط')]]} defaultValue={p.active ? 'yes' : 'no'} />)}
          {row('payment', say('Payment', 'الدفع'), p.payment === 'paid' ? say('Paid', 'دفع') : say('Not paid', 'لم يدفع'), p.payment, <SelectField id="e-payment" name="payment" label={say('Payment', 'الدفع')} options={[['paid', say('Paid', 'دفع')], ['due', say('Not paid', 'لم يدفع')]]} defaultValue={p.payment} />)}
          {row('accreditedOn', say('Accredited from', 'معتمد من'), p.accreditedOn && day(p.accreditedOn, lang), p.accreditedOn ?? '', input('accreditedOn', say('Accredited from', 'معتمد من'), p.accreditedOn, { type: 'date' }))}
          {row('accreditedUntil', say('Accredited until', 'معتمد حتى'), p.accreditedUntil && day(p.accreditedUntil, lang), p.accreditedUntil ?? '', input('accreditedUntil', say('Accredited until', 'معتمد حتى'), p.accreditedUntil, { type: 'date' }))}
          {row('number', say('Accreditation number', 'رقم الاعتماد'), p.number && <bdi>{p.number}</bdi>, p.number ?? '', input('number', say('Accreditation number', 'رقم الاعتماد'), p.number, { dir: 'ltr', maxLength: 60 }))}
          <EditRow lang={lang} label={say('Responsible staff member', 'الموظف المسؤول')} value={staff.find((x) => x.id === p.ownerId)?.name} now={p.ownerId ?? ''} action={setOwner.bind(null, lang, id)}><SelectField id="e-owner" name="owner" label={say('Responsible staff member', 'الموظف المسؤول')} empty={say('Nobody', 'لا أحد')} options={ownerChoices(staff, p.ownerId)} defaultValue={p.ownerId ?? ''} /></EditRow>
          <details className="sure"><summary>{say('Change several at once', 'تعديل عدة خانات معاً')}</summary><ActionForm action={saveStatus.bind(null, lang, id)} submit={say('Save status', 'حفظ الحالة')} busy="…">
          <div className="pair"><SelectField name="stage" label={say('Stage', 'المرحلة')} options={providerStage.enumValues.map((v) => [v, stageText[v][lang]])} defaultValue={p.stage} /><SelectField name="active" label={say('Account', 'الحساب')} options={[['yes', say('Active', 'نشط')], ['no', say('Not active', 'غير نشط')]]} defaultValue={p.active ? 'yes' : 'no'} /></div>
          <div className="pair"><SelectField name="payment" label={say('Payment', 'الدفع')} options={[['paid', say('Paid', 'دفع')], ['due', say('Not paid', 'لم يدفع')]]} defaultValue={p.payment} /></div>
          <div className="pair"><Field name="accreditedOn" type="date" label={say('Accredited from', 'معتمد من')} defaultValue={p.accreditedOn ?? ''} /><Field name="accreditedUntil" type="date" label={say('Accredited until', 'معتمد حتى')} defaultValue={p.accreditedUntil ?? ''} /></div>
          <Field name="number" label={say('Accreditation number', 'رقم الاعتماد')} hint={say(`Made automatically when you choose "Accredited", such as ${nameLetters(p.name)}-${today().slice(0, 4)}-483920. To get a new one, empty the box and save.`, `يُنشأ تلقائياً عند اختيار «معتمد»، مثل ${nameLetters(p.name)}-${today().slice(0, 4)}-483920. للحصول على رقم جديد، أفرغ الخانة واحفظ.`)} defaultValue={p.number ?? ''} maxLength={60} dir="ltr" autoComplete="off" />
        </ActionForm></details></div>
        <div id="details"><h2>{say('Company details', 'بيانات الشركة')}</h2><p className="muted">{say('Press any line to change it. Each one is saved by itself.', 'اضغط على أي سطر لتعديله. كل سطر يُحفظ وحده.')}</p>
          {row('name', say('Name', 'الاسم'), <bdi>{p.name}</bdi>, p.name, input('name', say('Name', 'الاسم'), p.name))}
          {row('nameAr', say('Name in Arabic', 'الاسم بالعربية'), p.nameAr, p.nameAr ?? '', input('nameAr', say('Name in Arabic', 'الاسم بالعربية'), p.nameAr, { dir: 'rtl' }))}
          {row('kind', say('Type', 'النوع'), p.kind === 'individual' ? say('Trainer', 'مدرّب') : say('Organisation', 'مؤسسة'), p.kind, <SelectField id="e-kind" name="kind" label={say('Type', 'النوع')} options={[['organisation', say('Organisation', 'مؤسسة')], ['individual', say('Individual trainer', 'مدرّب مستقل')]]} defaultValue={p.kind} />)}
          {row('contactName', say('Contact person', 'الشخص المسؤول'), p.contactName, p.contactName ?? '', input('contactName', say('Contact person', 'الشخص المسؤول'), p.contactName, { maxLength: 120 }))}
          {row('email', say('Email', 'البريد الإلكتروني'), p.email && <bdi>{p.email}</bdi>, p.email ?? '', input('email', say('Email', 'البريد الإلكتروني'), p.email, { type: 'email', dir: 'ltr' }))}
          {row('phone', say('Phone', 'الهاتف'), p.phone && <bdi>{p.phone}</bdi>, p.phone ?? '', input('phone', say('Phone', 'الهاتف'), p.phone, { dir: 'ltr', maxLength: 40 }))}
          {row('website', say('Website', 'الموقع الإلكتروني'), p.website && <bdi>{p.website}</bdi>, p.website ?? '', input('website', say('Website', 'الموقع الإلكتروني'), p.website, { dir: 'ltr', maxLength: 300 }))}
          {row('country', say('Country', 'البلد'), isCountry(p.country) ? countryName(p.country, lang) : p.country, p.country, <SelectField id="e-country" name="country" label={say('Country', 'البلد')} options={countryOptions(lang)} defaultValue={p.country} />)}
          {row('address', say('Address', 'العنوان'), p.address, p.address ?? '', input('address', say('Address', 'العنوان'), p.address, { maxLength: 250 }))}
          {row('registrationNumber', say('Registration number', 'رقم التسجيل'), p.registrationNumber && <bdi>{p.registrationNumber}</bdi>, p.registrationNumber ?? '', input('registrationNumber', say('Registration number', 'رقم التسجيل'), p.registrationNumber, { dir: 'ltr', maxLength: 60 }))}
          {row('listed', say('Public directory', 'الدليل العام'), p.listed ? say('Shown', 'ظاهر') : say('Hidden', 'مخفي'), String(p.listed), <Tick name="listed" defaultChecked={p.listed}>{say('Show in the public directory. The provider has agreed to this.', 'إظهاره في الدليل العام، وقد وافق المزوّد على ذلك.')}</Tick>)}
          {row('notes', say('Notes for staff', 'ملاحظات للموظفين'), p.notes, p.notes ?? '', <AreaField id="e-notes" name="notes" label={say('Notes for staff', 'ملاحظات للموظفين')} defaultValue={p.notes ?? ''} maxLength={2000} rows={3} />)}
          <details className="sure"><summary>{say('Change several at once', 'تعديل عدة خانات معاً')}</summary><ProviderForm lang={lang} provider={p} /></details></div>
      </div></> },
        { id: 'money', text: say('Money and statement', 'المالية وكشف الحساب'), body: <><MoneyFile lang={lang} provider={p} data={cash} />
      <div className="group" id="limits"><div className="stack"><h2>{say('How this company pays', 'طريقة محاسبة الشركة')}</h2><p className="muted">{say('Counted in each accreditation year. A new year starts with each renewal.', 'تُحسب لكل سنة اعتماد، وتبدأ من جديد مع كل تجديد.')}</p>{offers.length === 0 && <p><Link href={`${path}/rules#packages`}>{say('Add packages', 'إضافة باقات')}</Link></p>}</div><div className="stack">
        <Rows tight rows={[...plan, ...(p.accreditedUntil ? [[say('Ends on', 'تنتهي في'), day(p.accreditedUntil, lang)] as [string, string]] : [])]} />
        {use && <div className="notice"><p>{say(`Used since ${use.start}: ${use.used} ${unitText[use.basis].en}. Already charged: ${use.charged}. `, `المستخدم منذ ${use.start}: ${use.used} ${unitText[use.basis].ar}. المحسوب من قبل: ${use.charged}. `)}<b>{say(`To charge: ${use.units}, `, `المطلوب حسابه: ${use.units}، `)}<bdi>{money(use.amount, use.currency, lang)}</bdi></b></p>{use.units > 0 && <ActionForm key={use.units} compact lang={lang} action={chargeUse.bind(null, lang, id)} submit={say('Add it to the amounts to collect', 'إضافته إلى المبالغ المطلوبة')} busy="…" className="btn line"><input type="hidden" name="key" value={randomUUID()} /></ActionForm>}</div>}
        {offers.length > 0 && <details className="add"><summary>{say('Give a package', 'منح باقة')}</summary><ActionForm key="pk" lang={lang} action={saveLimits.bind(null, lang, id, 'package')} submit={say('Give this package', 'منح هذه الباقة')} busy="…" className="btn line"><input type="hidden" name="key" value={randomUUID()} /><SelectField name="package" label={say('Package', 'الباقة')} empty={say('Choose a package', 'اختر باقة')} options={offers.map((k) => [k.id, [k.name, k.certificates && say(`${k.certificates} certificates`, `${k.certificates} شهادة`), k.courses && say(`${k.courses} courses`, `${k.courses} دورة`), k.people && say(`${k.people} learners`, `${k.people} متدرب`), k.price && money(pence(k.price), k.currency, lang)].filter(Boolean).join(say(', ', '، '))])} /><Tick name="charge" defaultChecked>{say('Add its price to the amounts to collect', 'إضافة سعرها إلى المبالغ المطلوبة')}</Tick><div className="gap" /></ActionForm></details>}
        <ActionForm key={[p.chargeBy, p.certLimit, p.courseLimit, p.peopleLimit, p.learnerLimit, p.accreditedUntil].join()} lang={lang} action={savePlan.bind(null, lang, id)} submit={say('Save', 'حفظ')} busy="…">
          <SelectField name="chargeBy" label={say('Payment method', 'طريقة المحاسبة')} options={chargeBasis.enumValues.map((b) => [b, basisText[b][lang]])} defaultValue={basisOf(p)} />
          <div className="pair"><Field name="unitPrice" label={say('Price for one', 'سعر الوحدة')} hint={say('One certificate, batch, course or learner. Leave it empty for a package.', 'سعر الشهادة أو الدفعة أو الدورة أو المتدرب. اتركه فارغاً مع الباقة.')} defaultValue={p.unitPrice ?? ''} inputMode="decimal" maxLength={20} dir="ltr" autoComplete="off" /><SelectField name="unitCurrency" label={say('Currency', 'العملة')} options={Object.entries(currencies).map(([k, v]) => [k, v[lang]])} defaultValue={p.unitCurrency ?? 'GBP'} /></div>
          <p className="muted" style={{ marginBottom: '.8rem' }}>{say('Most in one year. Empty means no limit.', 'الحد الأقصى في السنة. الخانة الفارغة تعني بلا حد.')}</p>
          <div className="pair"><Field name="certLimit" label={say('Certificates', 'الشهادات')} defaultValue={p.certLimit ?? ''} inputMode="numeric" maxLength={7} dir="ltr" autoComplete="off" /><Field name="courseLimit" label={say('Courses', 'الدورات')} defaultValue={p.courseLimit ?? ''} inputMode="numeric" maxLength={7} dir="ltr" autoComplete="off" /></div>
          <div className="pair"><Field name="peopleLimit" label={say('Learners', 'المتدربون')} defaultValue={p.peopleLimit ?? ''} inputMode="numeric" maxLength={7} dir="ltr" autoComplete="off" /><Field name="learnerLimit" label={say('Certificates for the same learner', 'شهادات المتدرب الواحد')} defaultValue={p.learnerLimit ?? ''} inputMode="numeric" maxLength={7} dir="ltr" autoComplete="off" /></div>
          {p.accreditedUntil && <Field id="plan-until" name="accreditedUntil" type="date" label={say('Ends on', 'تنتهي في')} hint={say('The same date as the end of the accreditation', 'هو نفسه تاريخ انتهاء الاعتماد')} defaultValue={p.accreditedUntil} />}</ActionForm>
        {p.certLimit !== null && <details className="add"><summary>{say('Sell more certificates', 'بيع شهادات إضافية')}</summary><ActionForm key={p.certLimit} lang={lang} action={saveLimits.bind(null, lang, id, 'extra')} submit={say('Add certificates', 'إضافة الشهادات')} busy="…"><input type="hidden" name="key" value={randomUUID()} /><div className="pair"><Field name="extra" label={say('How many more', 'العدد الإضافي')} inputMode="numeric" maxLength={7} dir="ltr" autoComplete="off" /><Field id="x-price" name="price" label={say('Price', 'السعر')} optional={say('(optional)', '(اختياري)')} inputMode="decimal" maxLength={20} dir="ltr" autoComplete="off" /></div><SelectField id="x-cur" name="currency" label={say('Currency', 'العملة')} options={Object.entries(currencies).map(([k, v]) => [k, v[lang]])} defaultValue="GBP" /></ActionForm></details>}</div></div>
</> },
        { id: 'certs', text: say('Certificates', 'الشهادات'), n: total.n, body: <>
      <div className="block" id="certificates"><div className="title-line"><h2>{say(`Certificates: ${total.n}`, `الشهادات: ${total.n}`)}</h2>{total.n > 0 && <Link href={`${path}/certificates?provider=${id}`}>{say('See all', 'عرض الكل')}</Link>}</div>
        {unpaid.n > 0 && <div className="notice"><p>{say(`Not paid yet: ${unpaid.n}`, `شهادات لم تُدفع بعد: ${unpaid.n}`)}</p><ActionForm compact action={markPaid.bind(null, lang, id)} submit={say('Mark all as paid', 'سجّلها كلها مدفوعة')} busy="…" className="btn line" /></div>}
        {certs.length ? <CertificateTable lang={lang} rows={certs} staff /> : <p>{say('None issued yet.', 'لم تصدر أي شهادة بعد.')}</p>}</div>
</> },
        { id: 'follow', text: say('Tasks and notes', 'المهام والملاحظات'), body: <>
      <p className="actions"><Link className="btn line" href={`${path}/messages?c=${id}`}>{say('Messages', 'المحادثة')}</Link>{p.organisationId && <Link className="btn line" href={`${path}/agreements?provider=${id}#send`}>{say('Send an agreement', 'إرسال اتفاقية')}</Link>}<Link className="btn line" href={`${path}/library/returned?provider=${id}`}>{say('Returned documents', 'المستندات المعادة')}</Link>{p.number && p.listed && <a className="btn line" href={`/${lang}${providerPath(p.number)}`} target="_blank">{say('Public page', 'الصفحة العامة')}</a>}</p>
      <Desk lang={lang} me={me} about={{ provider: id }} />
      {apps.length > 0 && <div className="group"><h2>{say('Applications', 'الطلبات')}</h2><ul className="plain-list">{apps.map((a) => <li key={a.id}>{a.status === 'draft' ? a.number : <Link href={`${path}/applications/${a.id}`}>{a.number}</Link>} <StatusTag status={a.status} lang={lang} /></li>)}</ul></div>}
      <div className="group"><h2>{say('History', 'المسيرة')}</h2><ul className="plain-list">{journey.map((j, i) => <li key={i}><bdi>{j.text}</bdi> <span className="muted">{day(j.at.toISOString().slice(0, 10), lang)}</span></li>)}</ul></div>
</> },
        { id: 'papers', text: say('Files and logo', 'الملفات والشعار'), body: <>
      <UploadNote result={one(s.upload)} lang={lang} />
      <div className="group"><div className="stack"><h2>{say('Logo on certificates', 'الشعار على الشهادات')}</h2></div><div className="stack">
        {waiting && <div className="notice"><p><b>{say('A new logo is waiting for you', 'شعار جديد بانتظار موافقتك')}</b></p>{picture(waiting.id)}<div className="quiet-actions">{logoAct(waiting.id, 'approve', say('Approve', 'موافقة'))}{logoAct(waiting.id, 'reject', say('Reject', 'رفض'))}</div></div>}
        {logo && <div>{picture(logo.id)}{logoAct(logo.id, 'remove', say('Remove', 'إزالة'))}</div>}
        <UploadForm lang={lang} kind="logo" provider={id} submit={logo ? say('Replace the logo', 'استبدال الشعار') : say('Upload the logo', 'رفع الشعار')} /></div></div>
      <div className="group"><h2>{say('Signatures for certificates', 'تواقيع الشهادات')}</h2><Signatures lang={lang} list={await signaturesOf([p.id])} provider={p.id} manage /></div>
      <div className="group"><div className="stack"><h2>{say('Agreements', 'الاتفاقيات')}</h2><p className="muted">{say('The provider can download these from its account.', 'يستطيع المزوّد تنزيلها من حسابه.')}</p></div><div className="stack">
        {agreements.length > 0 && <ul className="plain-list">{agreements.map((f) => <li key={f.id}><a href={`/api/provider-files/${f.id}`}><bdi>{f.title}</bdi></a> <span className="muted">{fileSize(f.size, lang)}, {stamp(f.createdAt, lang)}</span>{editing(f)}<ActionForm compact action={removeFile.bind(null, lang, f.id)} submit={say('Delete', 'حذف')} busy="…" className="link-btn" /></li>)}</ul>}
        <UploadForm lang={lang} kind="agreement" provider={id} titled submit={say('Upload the agreement', 'رفع الاتفاقية')} /></div></div>
      <div className="group" id="company-files"><div className="stack"><h2>{say('Company files', 'ملفات الشركة')}</h2><p className="muted">{say('Upload several files at once.', 'يمكنك رفع عدة ملفات معاً.')}</p></div><div className="stack">
        {papers.length > 0 && <ul className="plain-list">{papers.map((f) => <li key={f.id}><a href={`/api/provider-files/${f.id}`}><bdi>{f.title}</bdi></a> <span className="muted">{fileSize(f.size, lang)}, {stamp(f.createdAt, lang)}, {f.shared ? say('the company can see it', 'تراه الشركة') : say('staff only', 'للموظفين فقط')}</span>{editing(f)}<ActionForm compact action={removeFile.bind(null, lang, f.id)} submit={say('Delete', 'حذف')} busy="…" className="link-btn" /></li>)}</ul>}
        <form method="post" encType="multipart/form-data" action={`/api/provider-files?lang=${lang}&kind=file&provider=${id}`}>
          <div className="field"><label htmlFor="files-f">{say('Files', 'الملفات')}</label><span className="hint">{say('Up to 10 files, 10 MB each and 25 MB together. PDF, Office or images.', 'حتى 10 ملفات، كل ملف حتى 10 م.ب ومجموعها حتى 25 م.ب. ملفات PDF أو Office أو صور.')}</span><input id="files-f" name="file" type="file" multiple required accept={ACCEPT} /></div>
          <div className="field"><label htmlFor="files-t">{say('Title', 'العنوان')} <span className="muted" style={{ fontWeight: 400 }}>{say('(optional)', '(اختياري)')}</span></label><input id="files-t" name="title" maxLength={200} dir="auto" autoComplete="off" /></div>
          <label className="check"><input type="checkbox" name="shared" /><span>{say('Show them to the company in its account', 'إظهارها للشركة في حسابها')}</span></label><div className="gap" />
          <button className="btn line">{say('Upload files', 'رفع الملفات')}</button></form></div></div>
</> },
        { id: 'who', text: say('Access and referral', 'الدخول والإحالة'), body: <>
      <span id="access" />{(!p.organisationId || invited) && <div className="group"><h2>{say('Sign-in account', 'حساب الدخول')}</h2><div className="stack">
        <p>{p.organisationId ? say('The owner has not opened the account yet. You can make a new link.', 'لم يفعّل صاحب الحساب حسابه بعد. يمكنك إنشاء رابط جديد.') : say('No account yet. Open one so the provider can sign in and issue certificates. You can then add more people to it.', 'لا يوجد حساب بعد. افتح حساباً ليدخل المزوّد ويصدر الشهادات، ثم أضف إليه أشخاصاً آخرين.')}</p>
        <ActionForm key="open" lang={lang} action={openAccount.bind(null, lang, id)} submit={p.organisationId ? say('New invitation link', 'رابط دعوة جديد') : say('Make invitation link', 'أنشئ رابط الدعوة')} busy="…" className={p.organisationId ? 'btn line' : 'btn'}>{!p.organisationId && <><div className="pair"><Field name="name" label={say('Full name of the person', 'الاسم الكامل للشخص')} defaultValue={p.contactName ?? ''} maxLength={120} dir="auto" autoComplete="off" /><Field name="email" type="email" label={say('Email', 'البريد الإلكتروني')} defaultValue={p.email ?? ''} maxLength={200} dir="ltr" autoComplete="off" /></div><SelectField name="language" label={say('Language of the invitation', 'لغة الدعوة')} options={[['en', 'English'], ['ar', 'العربية']]} defaultValue={lang} /></>}</ActionForm>
      </div></div>}
      {p.organisationId && <div className="block"><div className="title-line"><h2>{say(`People with access: ${people.length}`, `من يدخل إلى الحساب: ${people.length}`)}</h2><Link href={`${path}/clients/${p.organisationId}`}>{say('Client account', 'حساب العميل')}</Link></div><People lang={lang} orgId={p.organisationId} people={people} manage waiting={invited} /></div>}
      <div className="group" id="referral"><h2>{say('Responsible staff member', 'الموظف المسؤول')}</h2><ActionForm action={setOwner.bind(null, lang, id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><SelectField name="owner" label={say('Who looks after this company?', 'من يتابع هذه الشركة؟')} empty={say('Nobody', 'لا أحد')} options={ownerChoices(staff, p.ownerId)} defaultValue={p.ownerId ?? ''} /></ActionForm></div>
      <div className="group"><div className="stack"><h2>{say('Referrals', 'الإحالات')}</h2><p className="muted">{say('The discount is offered on this company’s next invoice once a company it sent has paid. ', 'يُعرض الخصم في الفاتورة التالية لهذه الشركة بعد أن تدفع شركة أحالتها. ')}<Link href={`${path}/rules#referral`}>{say('Discount rules', 'قواعد الخصم')}</Link></p></div><div className="stack">
        <p>{say('Referral code: ', 'كود الإحالة: ')}<b><bdi>{code}</bdi></b></p><CopyLink lang={lang} url={`${site.url}/${lang}/account/register?ref=${code}`} message={say('Get your training accredited by International CPD:', 'اعتمد تدريبك لدى International CPD:')} />
        <h3>{say(`Companies it sent to us: ${sent.length}`, `شركات أحالتها إلينا: ${sent.length}`)}</h3>
        {sent.length > 0 && <ul className="plain-list">{sent.map((x) => <li key={x.id}><b><Link href={`${path}/providers/${x.id}`}><bdi>{(lang === 'ar' && x.nameAr) || x.name}</bdi></Link></b> <span className="muted">{stageText[x.stage][lang]}. {x.referralRewardedAt ? say(`Discount given ${stamp(x.referralRewardedAt, lang)}`, `سُجّل الخصم ${stamp(x.referralRewardedAt, lang)}`) : say('No discount given yet', 'لم يُمنح خصم بعد')}</span><ActionForm compact action={markRewarded.bind(null, lang, x.id)} submit={x.referralRewardedAt ? say('Undo', 'تراجع') : say('Mark the discount as given', 'سجّل أن الخصم مُنح')} busy="…" className="link-btn"><input type="hidden" name="do" value={x.referralRewardedAt ? 'no' : 'yes'} /></ActionForm></li>)}</ul>}
        <ActionForm action={setReferrer.bind(null, lang, id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><SelectField name="referredBy" label={say('Who referred this company to us?', 'من أحال هذه الشركة إلينا؟')} empty={say('Nobody', 'لا أحد')} options={others.filter((x) => x.id !== id).map((x) => [x.id, (lang === 'ar' && x.nameAr) || x.name])} defaultValue={p.referredBy ?? ''} /></ActionForm></div></div>
      <div className="group"><h2>{say('Delete', 'الحذف')}</h2><details className="sure"><summary>{say('Delete this provider', 'حذف هذا المزوّد')}</summary><p>{say('This cannot be undone.', 'لا يمكن التراجع عن الحذف.')}</p><ActionForm compact action={removeProvider.bind(null, lang, id)} submit={say('Delete', 'حذف')} busy="…" /></details></div></> },
      ]} />
    </div></section>
  );
}
