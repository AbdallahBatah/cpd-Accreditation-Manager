import { saveProvider, saveRecord } from '@/actions/records';
import { ActionForm, Field, SelectField, Tick } from '@/components/ActionForm';
import { countryOptions } from '@/content/countries';
import { services } from '@/content/services';
import type { accreditationRecords, providers } from '@/db/schema';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';

type Provider = typeof providers.$inferSelect;
export function ProviderForm({ lang, provider: p }: { lang: Lang; provider?: Provider }) {
  const say = words(lang); const optional = say('(optional)', '(اختياري)');
  return (
    <ActionForm action={saveProvider.bind(null, lang, p?.id ?? null)} submit={p ? say('Save', 'حفظ') : say('Add provider', 'إضافة المزوّد')} busy="…" resetOnOk={!p}>
      <div className="pair"><Field name="name" label={say('Name', 'الاسم')} defaultValue={p?.name} maxLength={200} dir="auto" autoComplete="off" /><Field name="nameAr" label={say('Name in Arabic', 'الاسم بالعربية')} optional={optional} defaultValue={p?.nameAr ?? ''} maxLength={200} dir="rtl" autoComplete="off" /></div>
      <div className="pair"><SelectField name="country" label={say('Country', 'البلد')} options={countryOptions(lang)} empty={say('Choose a country', 'اختر البلد')} defaultValue={p?.country} /><Field name="website" label={say('Website', 'الموقع الإلكتروني')} optional={optional} defaultValue={p?.website ?? ''} maxLength={300} dir="ltr" autoComplete="off" /></div>
      <Tick name="listed" defaultChecked={p?.listed}>{say('Show in the public directory. The provider has agreed to this.', 'إظهاره في الدليل العام، وقد وافق المزوّد على ذلك.')}</Tick><div className="gap" />
    </ActionForm>
  );
}

export function RecordForm({ lang, record: r, providers: list }: { lang: Lang; record?: typeof accreditationRecords.$inferSelect; providers: Provider[] }) {
  const say = words(lang); const optional = say('(optional)', '(اختياري)');
  return (
    <ActionForm action={saveRecord.bind(null, lang, r?.id ?? null)} submit={r ? say('Save', 'حفظ') : say('Add to the public register', 'إضافة إلى السجل العام')} busy="…">
      <Field name="title" label={say('Name of the course or activity', 'اسم الدورة أو النشاط')} defaultValue={r?.title} maxLength={300} dir="auto" autoComplete="off" />
      <div className="pair"><SelectField name="providerId" label={say('Provider', 'المزوّد')} options={list.map((p) => [p.id, (lang === 'ar' && p.nameAr) || p.name])} empty={say('Choose a provider', 'اختر المزوّد')} defaultValue={r?.providerId} /><SelectField name="category" label={say('Category', 'الفئة')} options={services.map((s) => [s.slug, s.name[lang]])} empty={say('Choose a category', 'اختر الفئة')} defaultValue={r?.category} /></div>
      <div className="pair"><Field name="reference" label={say('Reference', 'الرقم المرجعي')} hint={say('The number printed on the certificate', 'الرقم المطبوع على الشهادة')} defaultValue={r?.reference} maxLength={60} dir="ltr" autoComplete="off" spellCheck={false} /><Field name="cpdHours" label={say('CPD hours', 'ساعات CPD')} optional={optional} hint={say('The highest number approved', 'الحد الأقصى المعتمد')} defaultValue={r?.cpdHours ? String(Number(r.cpdHours)) : ''} inputMode="decimal" maxLength={10} dir="ltr" autoComplete="off" /></div>
      <div className="pair"><Field name="issuedOn" type="date" label={say('Issued', 'تاريخ الإصدار')} defaultValue={r?.issuedOn} /><Field name="expiresOn" type="date" label={say('Valid until', 'سارٍ حتى')} defaultValue={r?.expiresOn} /></div>
      <div className="pair"><Field name="deliveryMode" label={say('Delivery', 'طريقة التقديم')} optional={optional} defaultValue={r?.deliveryMode ?? ''} maxLength={120} dir="auto" autoComplete="off" /><SelectField name="status" label={say('Status', 'الحالة')} options={[['active', say('Current', 'سارٍ')], ['suspended', say('Suspended', 'معلّق')], ['withdrawn', say('Withdrawn', 'مسحوب')]]} defaultValue={r?.status === 'expired' ? 'active' : r?.status ?? 'active'} /></div>
      {!r && <><Tick name="decided">{say('A decision to approve this activity has been made and recorded. Adding it here makes it public at once.', 'صدر قرار بالموافقة على هذا النشاط وتم توثيقه. إضافته هنا تجعله ظاهراً للجميع فوراً.')}</Tick><div className="gap" /></>}
    </ActionForm>
  );
}
