import { and, asc, count, desc, eq, isNull } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { markRewarded, setOwner, setReferrer } from '@/actions/owners';
import { decideLogo, editFile, markPaid, openAccount, quickStatus, removeFile, saveStatus } from '@/actions/providers';
import { removeProvider } from '@/actions/records';
import { ActionForm, Field, SelectField, Tick } from '@/components/ActionForm';
import { StatusTag } from '@/components/ApplicationParts';
import { People } from '@/components/People';
import { CopyLink } from '@/components/CopyLink';
import { MoneyFile } from '@/components/Money';
import { CertificateTable, CompanyHead, UploadForm, UploadNote, Signatures } from '@/components/ProviderParts';
import { ProviderForm } from '@/components/RecordForms';
import { day, statusText } from '@/components/RecordResult';
import { countryName, isCountry } from '@/content/countries';
import { db } from '@/db';
import { accreditationRecords, applications, certificates, memberships, providerBilling, providerFiles, providers, providerStage, users } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { isId } from '@/lib/applications';
import { ACCEPT, fileSize } from '@/lib/file-types';
import { signaturesOf } from '@/lib/certificate-extras';
import { words } from '@/lib/form';
import { moneyOf } from '@/lib/money';
import { ownerChoices, staffList } from '@/lib/owners';
import { referralCode } from '@/lib/referrals';
import { site } from '@/lib/site';
import { one, read, type PageParams } from '@/lib/page';
import { addDays, billingText, issueBlock, nameLetters, stageText, today, RENEW_DAYS } from '@/lib/providers';
import { currentStatus } from '@/lib/records';
import { staffTitle } from '@/lib/staff-pages';
import { stamp } from '@/lib/stamp';

export const generateMetadata = staffTitle('/providers');
export default async function Page({ params, searchParams }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const { id } = await params; const say = words(lang); const s = await searchParams;
  await requireFull(lang);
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
  const editing = (f: (typeof files)[number]) => <details className="sure"><summary>{say('Edit', 'تعديل')}</summary><ActionForm compact action={editFile.bind(null, lang, f.id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><Field name="title" id={`t-${f.id}`} label={say('Title', 'العنوان')} defaultValue={f.title} maxLength={200} dir="auto" />{f.kind === 'file' && <Tick name="shared" defaultChecked={f.shared}>{say('Show it to the company in its account', 'إظهاره للشركة في حسابها')}</Tick>}</ActionForm></details>;
  const invited = people.length > 0 && people.every(({ u }) => !u.emailVerified && !u.disabledAt);
  const block = issueBlock(p); const agreements = files.filter((f) => f.kind === 'agreement'); const papers = files.filter((f) => f.kind === 'file'); const logo = files.find((f) => f.kind === 'logo' && f.approved), waiting = files.find((f) => f.kind === 'logo' && !f.approved); const path = `/${lang}/staff`;
  const ending = p.stage === 'accredited' && p.accreditedUntil && p.accreditedUntil <= addDays(today(), RENEW_DAYS);
  const journey = [
    { at: p.createdAt, text: say('Added to the list', 'أُضيف إلى القائمة') }, ...(p.accreditedOn ? [{ at: new Date(p.accreditedOn), text: say('Accredited', 'حصل على الاعتماد') }] : []),
    ...apps.map((a) => ({ at: a.createdAt, text: say(`Application ${a.number}`, `الطلب ${a.number}`) })), ...courses.map((c) => ({ at: c.createdAt, text: say(`Course added: ${c.title}`, `أُضيفت دورة: ${c.title}`) })), ...agreements.map((a) => ({ at: a.createdAt, text: say(`Agreement: ${a.title}`, `اتفاقية: ${a.title}`) })),
  ].sort((a, b) => +b.at - +a.at).slice(0, 20);
  const logoAct = (fid: string, what: string, label: string) => <ActionForm compact action={decideLogo.bind(null, lang, fid)} submit={label} busy="…" className={what === 'approve' ? 'btn line' : 'link-btn'}><input type="hidden" name="do" value={what} /></ActionForm>;
  // eslint-disable-next-line @next/next/no-img-element
  const picture = (fid: string) => <img className="their-logo" src={`/api/provider-files/${fid}`} alt={say(`Logo of ${p.name}`, `شعار ${p.name}`)} />;
  return (
    <section className="band sheet"><div className="wrap">
      <p><Link href={`${path}/providers`}>{say('All providers', 'كل المزوّدين')}</Link></p>
      <CompanyHead p={p} lang={lang} logo={logo?.id} title={[p.kind === 'individual' ? say('Trainer', 'مدرّب') : say('Organisation', 'مؤسسة'), isCountry(p.country) ? countryName(p.country, lang) : p.country, p.contactName].filter(Boolean).join(say(', ', '، '))}>
        <p className="contact">{p.email && <a href={`mailto:${p.email}`}><bdi>{p.email}</bdi></a>}{p.phone && <a href={`tel:${p.phone.replace(/[^+\d]/g, '')}`}><bdi>{p.phone}</bdi></a>}{p.website && <a href={p.website} target="_blank" rel="noreferrer"><bdi>{new URL(p.website).host}</bdi></a>}</p></CompanyHead>
      <nav className="jump" aria-label={say('Sections', 'الأقسام')}>{[['details', say('Edit details', 'تعديل البيانات')], ['status', say('Status', 'الحالة')], ['money', say('Money and invoices', 'المالية والفواتير')], ['courses', say('Courses', 'الدورات')], ['certificates', say('Certificates', 'الشهادات')], ['access', say('Access', 'الدخول')], ['company-files', say('Files', 'الملفات')], ['referral', say('Responsible and referral', 'المسؤول والإحالة')]].map(([h, t]) => <a key={h} href={`#${h}`}>{t}</a>)}</nav>
      {one(s.done) === 'added' && <p className="notice good" role="status">{say('Added. Set the status below, then open an account and add courses.', 'أُضيف المزوّد. حدد حالته أدناه، ثم افتح له حساباً وأضف دوراته.')}</p>}
      <p className={`notice ${block ? '' : 'good'}`}>{block ? <><b>{say('Cannot issue certificates now. ', 'لا يستطيع إصدار الشهادات الآن. ')}</b>{block[lang]}</> : say('Can issue certificates for the current courses below.', 'يستطيع إصدار الشهادات للدورات السارية أدناه.')}</p>
      {ending && <div className="notice bad"><p>{p.accreditedUntil! < today() ? say('The accreditation ended on ', 'انتهى الاعتماد في ') : say('The accreditation ends on ', 'ينتهي الاعتماد في ')}{day(p.accreditedUntil!, lang)}.</p><ActionForm compact action={quickStatus.bind(null, lang, id)} submit={say('Renew for one year', 'تجديد لمدة سنة')} busy="…" className="btn line"><input type="hidden" name="do" value="renew" /></ActionForm></div>}

      <div className="group" id="details"><h2>{say('Company details', 'بيانات الشركة')}</h2><div><ProviderForm lang={lang} provider={p} />
        <details className="sure"><summary>{say('Delete this provider', 'حذف هذا المزوّد')}</summary><p>{say('This cannot be undone.', 'لا يمكن التراجع عن الحذف.')}</p><ActionForm compact action={removeProvider.bind(null, lang, id)} submit={say('Delete', 'حذف')} busy="…" /></details></div></div>
      <div className="group" id="status"><div className="stack"><h2>{say('Status', 'الحالة')}</h2><p className="muted">{say('To issue certificates, a provider must be accredited, active, paid and within its dates.', 'لإصدار الشهادات يجب أن يكون المزوّد معتمداً ونشطاً ودافعاً، وضمن مدة اعتماده.')}</p></div>
        <ActionForm action={saveStatus.bind(null, lang, id)} submit={say('Save status', 'حفظ الحالة')} busy="…">
          <div className="pair"><SelectField name="stage" label={say('Stage', 'المرحلة')} options={providerStage.enumValues.map((v) => [v, stageText[v][lang]])} defaultValue={p.stage} /><SelectField name="active" label={say('Account', 'الحساب')} options={[['yes', say('Active', 'نشط')], ['no', say('Not active', 'غير نشط')]]} defaultValue={p.active ? 'yes' : 'no'} /></div>
          <div className="pair"><SelectField name="payment" label={say('Payment', 'الدفع')} options={[['paid', say('Paid', 'دفع')], ['due', say('Not paid', 'لم يدفع')]]} defaultValue={p.payment} /><SelectField name="billing" label={say('Certificate fees', 'رسوم الشهادات')} options={providerBilling.enumValues.map((v) => [v, billingText[v][lang]])} defaultValue={p.billing} /></div>
          <div className="pair"><Field name="accreditedOn" type="date" label={say('Accredited from', 'معتمد من')} defaultValue={p.accreditedOn ?? ''} /><Field name="accreditedUntil" type="date" label={say('Accredited until', 'معتمد حتى')} defaultValue={p.accreditedUntil ?? ''} /></div>
          <Field name="number" label={say('Accreditation number', 'رقم الاعتماد')} hint={say(`Made automatically when you choose "Accredited", such as ${nameLetters(p.name)}-${today().slice(0, 4)}-483920. To get a new one, empty the box and save.`, `يُنشأ تلقائياً عند اختيار «معتمد»، مثل ${nameLetters(p.name)}-${today().slice(0, 4)}-483920. للحصول على رقم جديد، أفرغ الخانة واحفظ.`)} defaultValue={p.number ?? ''} maxLength={60} dir="ltr" autoComplete="off" />
        </ActionForm></div>

      <div className="block"><div className="title-line"><h2>{say('Money and invoices', 'المالية والفواتير')}</h2></div><MoneyFile lang={lang} provider={p} data={await moneyOf(p.id)} /></div>

      <div className="group" id="courses"><div className="stack"><h2>{say('Courses', 'الدورات')}</h2><p><Link className="btn line" href={`${path}/courses?provider=${id}#add`}>{say('Add a course', 'إضافة دورة')}</Link></p></div>
        {courses.length ? <ul className="plain-list">{courses.map((c) => { const now = currentStatus(c.status, c.expiresOn); return <li key={c.id}><b><Link href={`${path}/courses/${c.id}`}><bdi>{c.title}</bdi></Link></b> <span className={`status ${now}`}>{statusText[now][lang]}</span><br /><span className="muted"><bdi>{c.reference}</bdi>. {say('Until ', 'حتى ')}{day(c.expiresOn, lang)}</span> {['active', 'expired'].includes(now) && <Link href={`${path}/certificates/issue?course=${c.id}`}>{say('Issue certificates', 'إصدار شهادات')}</Link>}</li>; })}</ul> : <p>{say('No courses yet.', 'لا توجد دورات بعد.')}</p>}</div>

      <div className="block" id="certificates"><div className="title-line"><h2>{say(`Certificates: ${total.n}`, `الشهادات: ${total.n}`)}</h2>{total.n > 0 && <Link href={`${path}/certificates?provider=${id}`}>{say('See all', 'عرض الكل')}</Link>}</div>
        {unpaid.n > 0 && <div className="notice"><p>{say(`Not paid yet: ${unpaid.n}`, `شهادات لم تُدفع بعد: ${unpaid.n}`)}</p><ActionForm compact action={markPaid.bind(null, lang, id)} submit={say('Mark all as paid', 'سجّلها كلها مدفوعة')} busy="…" className="btn line" /></div>}
        {certs.length ? <CertificateTable lang={lang} rows={certs} staff /> : <p>{say('None issued yet.', 'لم تصدر أي شهادة بعد.')}</p>}</div>

      <span id="access" />{(!p.organisationId || invited) && <div className="group"><h2>{say('Sign-in account', 'حساب الدخول')}</h2><div className="stack">
        <p>{p.organisationId ? say('The owner has not opened the account yet. You can make a new link.', 'لم يفعّل صاحب الحساب حسابه بعد. يمكنك إنشاء رابط جديد.') : say('No account yet. Open one so the provider can sign in and issue certificates. You can then add more people to it.', 'لا يوجد حساب بعد. افتح حساباً ليدخل المزوّد ويصدر الشهادات، ثم أضف إليه أشخاصاً آخرين.')}</p>
        <ActionForm key="open" lang={lang} action={openAccount.bind(null, lang, id)} submit={p.organisationId ? say('New invitation link', 'رابط دعوة جديد') : say('Make invitation link', 'أنشئ رابط الدعوة')} busy="…" className={p.organisationId ? 'btn line' : 'btn'}>{!p.organisationId && <><div className="pair"><Field name="name" label={say('Full name of the person', 'الاسم الكامل للشخص')} defaultValue={p.contactName ?? ''} maxLength={120} dir="auto" autoComplete="off" /><Field name="email" type="email" label={say('Email', 'البريد الإلكتروني')} defaultValue={p.email ?? ''} maxLength={200} dir="ltr" autoComplete="off" /></div><SelectField name="language" label={say('Language of the invitation', 'لغة الدعوة')} options={[['en', 'English'], ['ar', 'العربية']]} defaultValue={lang} /></>}</ActionForm>
      </div></div>}
      {p.organisationId && <div className="block"><div className="title-line"><h2>{say(`People with access: ${people.length}`, `من يدخل إلى الحساب: ${people.length}`)}</h2><Link href={`${path}/clients/${p.organisationId}`}>{say('Client account', 'حساب العميل')}</Link></div><People lang={lang} orgId={p.organisationId} people={people} manage waiting={invited} /></div>}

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
      <div className="group" id="referral"><h2>{say('Responsible staff member', 'الموظف المسؤول')}</h2><ActionForm action={setOwner.bind(null, lang, id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><SelectField name="owner" label={say('Who looks after this company?', 'من يتابع هذه الشركة؟')} empty={say('Nobody', 'لا أحد')} options={ownerChoices(staff, p.ownerId)} defaultValue={p.ownerId ?? ''} /></ActionForm></div>
      <div className="group"><div className="stack"><h2>{say('Referrals', 'الإحالات')}</h2><p className="muted">{say('Give any discount as a line on the invoice, then tick it off here.', 'أضف الخصم سطراً في الفاتورة، ثم سجّله هنا.')}</p></div><div className="stack">
        <p>{say('Referral code: ', 'كود الإحالة: ')}<b><bdi>{code}</bdi></b></p><CopyLink lang={lang} url={`${site.url}/${lang}/account/register?ref=${code}`} message={say('Get your training accredited by International CPD:', 'اعتمد تدريبك لدى International CPD:')} />
        <h3>{say(`Companies it sent to us: ${sent.length}`, `شركات أحالتها إلينا: ${sent.length}`)}</h3>
        {sent.length > 0 && <ul className="plain-list">{sent.map((x) => <li key={x.id}><b><Link href={`${path}/providers/${x.id}`}><bdi>{(lang === 'ar' && x.nameAr) || x.name}</bdi></Link></b> <span className="muted">{stageText[x.stage][lang]}. {x.referralRewardedAt ? say(`Discount given ${stamp(x.referralRewardedAt, lang)}`, `سُجّل الخصم ${stamp(x.referralRewardedAt, lang)}`) : say('No discount given yet', 'لم يُمنح خصم بعد')}</span><ActionForm compact action={markRewarded.bind(null, lang, x.id)} submit={x.referralRewardedAt ? say('Undo', 'تراجع') : say('Mark the discount as given', 'سجّل أن الخصم مُنح')} busy="…" className="link-btn"><input type="hidden" name="do" value={x.referralRewardedAt ? 'no' : 'yes'} /></ActionForm></li>)}</ul>}
        <ActionForm action={setReferrer.bind(null, lang, id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><SelectField name="referredBy" label={say('Who referred this company to us?', 'من أحال هذه الشركة إلينا؟')} empty={say('Nobody', 'لا أحد')} options={others.filter((x) => x.id !== id).map((x) => [x.id, (lang === 'ar' && x.nameAr) || x.name])} defaultValue={p.referredBy ?? ''} /></ActionForm></div></div>
      {apps.length > 0 && <div className="group"><h2>{say('Applications', 'الطلبات')}</h2><ul className="plain-list">{apps.map((a) => <li key={a.id}>{a.status === 'draft' ? a.number : <Link href={`${path}/applications/${a.id}`}>{a.number}</Link>} <StatusTag status={a.status} lang={lang} /></li>)}</ul></div>}
      <div className="group"><h2>{say('History', 'المسيرة')}</h2><ul className="plain-list">{journey.map((j, i) => <li key={i}><bdi>{j.text}</bdi> <span className="muted">{day(j.at.toISOString().slice(0, 10), lang)}</span></li>)}</ul></div>
    </div></section>
  );
}
