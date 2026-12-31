import { saveProvider, saveRecord } from '@/actions/records';
import { ActionForm, AreaField, Field, SelectField, Tick } from '@/components/ActionForm';
import { countryOptions } from '@/content/countries';
import { services } from '@/content/services';
import type { accreditationRecords, providers } from '@/db/schema';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';

type Provider = typeof providers.$inferSelect;
export const currencyChoices: [string, string][] = ['GBP', 'USD', 'EUR', 'JOD', 'SAR', 'AED'].map((c) => [c, c]);
export function ProviderForm({ lang, provider: p }: { lang: Lang; provider?: Provider }) {
  const say = words(lang); const optional = say('(optional)', '(اختياري)');
  return (
    <ActionForm action={saveProvider.bind(null, lang, p?.id ?? null)} submit={p ? say('Save', 'حفظ') : say('Add provider', 'إضافة المزوّد')} busy="…" resetOnOk={!p}>
      <div className="pair"><Field name="name" label={say('Name', 'الاسم')} defaultValue={p?.name} maxLength={200} dir="auto" autoComplete="off" /><Field name="nameAr" label={say('Name in Arabic', 'الاسم بالعربية')} optional={optional} defaultValue={p?.nameAr ?? ''} maxLength={200} dir="rtl" autoComplete="off" /></div>
      <div className="pair"><SelectField name="country" label={say('Country', 'البلد')} options={countryOptions(lang)} empty={say('Choose a country', 'اختر البلد')} defaultValue={p?.country} /><Field name="website" label={say('Website', 'الموقع الإلكتروني')} optional={optional} defaultValue={p?.website ?? ''} maxLength={300} dir="ltr" autoComplete="off" /></div>
      <div className="pair"><SelectField name="kind" label={say('Type', 'النوع')} options={[['organisation', say('Organisation', 'مؤسسة')], ['individual', say('Individual trainer', 'مدرّب مستقل')]]} defaultValue={p?.kind ?? 'organisation'} /><Field name="contactName" label={say('Contact person', 'الشخص المسؤول')} optional={optional} defaultValue={p?.contactName ?? ''} maxLength={120} dir="auto" autoComplete="off" /></div>
      <div className="pair"><Field name="email" type="email" label={say('Email', 'البريد الإلكتروني')} optional={optional} defaultValue={p?.email ?? ''} maxLength={200} dir="ltr" autoComplete="off" /><Field name="phone" label={say('Phone', 'الهاتف')} optional={optional} defaultValue={p?.phone ?? ''} maxLength={40} dir="ltr" autoComplete="off" /></div>
      <div className="pair"><Field name="registrationNumber" label={say('Company registration number', 'رقم تسجيل الشركة')} optional={optional} defaultValue={p?.registrationNumber ?? ''} maxLength={60} dir="ltr" autoComplete="off" /><Field name="address" label={say('Address', 'العنوان')} optional={optional} defaultValue={p?.address ?? ''} maxLength={250} dir="auto" autoComplete="off" /></div>
      <AreaField name="notes" label={say('Notes for staff', 'ملاحظات للموظفين')} optional={optional} defaultValue={p?.notes ?? ''} maxLength={2000} rows={2} />
      <Tick name="listed" defaultChecked={p?.listed}>{say('Show in the public directory. The provider has agreed to this.', 'إظهاره في الدليل العام، وقد وافق المزوّد على ذلك.')}</Tick><div className="gap" />
    </ActionForm>
  );
}

/** What is already known about a new course, such as from an application. */
export type Start = Partial<Pick<typeof accreditationRecords.$inferSelect, 'title' | 'category' | 'providerId' | 'reference' | 'issuedOn' | 'expiresOn'>>;
export function RecordForm({ lang, record: r, providers: list, start }: { lang: Lang; record?: typeof accreditationRecords.$inferSelect; providers: Provider[]; start?: Start }) {
  const v = r ?? start;
  const say = words(lang); const optional = say('(optional)', '(اختياري)');
  return (
    <ActionForm action={saveRecord.bind(null, lang, r?.id ?? null)} submit={r ? say('Save', 'حفظ') : say('Add to the public register', 'إضافة إلى السجل العام')} busy="…">
      <Field name="title" label={say('Name of the course or activity', 'اسم الدورة أو النشاط')} defaultValue={v?.title} maxLength={300} dir="auto" autoComplete="off" />
      <div className="pair"><SelectField name="providerId" label={say('Provider', 'المزوّد')} options={list.map((p) => [p.id, (lang === 'ar' && p.nameAr) || p.name])} empty={say('Choose a provider', 'اختر المزوّد')} defaultValue={v?.providerId} /><SelectField name="category" label={say('Category', 'الفئة')} options={services.map((s) => [s.slug, s.name[lang]])} empty={say('Choose a category', 'اختر الفئة')} defaultValue={v?.category} /></div>
      <div className="pair"><Field name="reference" label={say('Reference', 'الرقم المرجعي')} hint={say('The number printed on the certificate', 'الرقم المطبوع على الشهادة')} defaultValue={v?.reference} maxLength={60} dir="ltr" autoComplete="off" spellCheck={false} /><Field name="cpdHours" label={say('CPD hours', 'ساعات CPD')} optional={optional} hint={say('The highest number approved', 'الحد الأقصى المعتمد')} defaultValue={r?.cpdHours ? String(Number(r.cpdHours)) : ''} inputMode="decimal" maxLength={10} dir="ltr" autoComplete="off" /></div>
      <div className="pair"><Field name="issuedOn" type="date" label={say('Issued', 'تاريخ الإصدار')} defaultValue={v?.issuedOn} /><Field name="expiresOn" type="date" label={say('Valid until', 'سارٍ حتى')} defaultValue={v?.expiresOn} /></div>
      <div className="pair"><Field name="deliveryMode" label={say('Delivery', 'طريقة التقديم')} optional={optional} defaultValue={r?.deliveryMode ?? ''} maxLength={120} dir="auto" autoComplete="off" /><SelectField name="status" label={say('Status', 'الحالة')} options={[['active', say('Current', 'سارٍ')], ['suspended', say('Suspended', 'معلّق')], ['withdrawn', say('Withdrawn', 'مسحوب')]]} defaultValue={r?.status === 'expired' ? 'active' : r?.status ?? 'active'} /></div>
      <div className="pair"><Field name="certLimit" label={say('Most certificates for this course', 'أقصى عدد شهادات لهذه الدورة')} optional={optional} defaultValue={r?.certLimit ?? ''} inputMode="numeric" maxLength={7} dir="ltr" autoComplete="off" /><Field name="bookingUrl" label={say('Booking page', 'صفحة الحجز')} optional={optional} defaultValue={r?.bookingUrl ?? ''} maxLength={300} dir="ltr" autoComplete="off" /></div>
      <div className="pair"><Field name="price" label={say('Price for learners', 'السعر للمتدربين')} optional={optional} hint={say('Shown on the provider’s public page', 'يظهر في صفحة المزوّد العامة')} defaultValue={r?.price ?? ''} inputMode="decimal" maxLength={20} dir="ltr" autoComplete="off" /><SelectField name="currency" label={say('Currency', 'العملة')} options={currencyChoices} defaultValue={r?.currency ?? 'GBP'} /></div>
      <AreaField name="about" label={say('About this course', 'نبذة عن الدورة')} optional={optional} defaultValue={r?.about ?? ''} maxLength={1200} rows={3} />
      {!r && <><Tick name="decided">{say('A decision to approve this activity has been made and recorded. Adding it here makes it public at once.', 'صدر قرار بالموافقة على هذا النشاط وتم توثيقه. إضافته هنا تجعله ظاهراً للجميع فوراً.')}</Tick><div className="gap" /></>}
    </ActionForm>
  );
}
