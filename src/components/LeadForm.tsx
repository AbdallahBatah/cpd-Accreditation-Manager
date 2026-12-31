import { randomUUID } from 'node:crypto';
import { addLead, saveLead } from '@/actions/crm';
import { countryOptions } from '@/content/countries';
import type { enquiries } from '@/db/schema';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { currencies } from '@/lib/money';
import { ActionForm, AreaField, Field, SelectField } from './ActionForm';

export function LeadForm({ lang, lead: e, staff, companies, me }: { lang: Lang; lead?: typeof enquiries.$inferSelect; staff: [string, string][]; companies?: [string, string][]; me: string }) {
  const say = words(lang); const optional = say('(optional)', '(اختياري)');
  return <ActionForm lang={lang} action={e ? saveLead.bind(null, lang, e.id) : addLead.bind(null, lang)} submit={e ? say('Save details', 'حفظ البيانات') : say('Add lead', 'إضافة')} busy="…" className={e ? 'btn line' : 'btn'}>{!e && <input type="hidden" name="key" value={randomUUID()} />}
    <div className="pair"><Field id="l-name" name="name" label={say('Contact name', 'اسم الشخص')} defaultValue={e?.name} maxLength={120} dir="auto" autoComplete="off" /><Field id="l-org" name="organisation" label={say('Company', 'الشركة')} optional={optional} defaultValue={e?.organisation ?? ''} maxLength={160} dir="auto" autoComplete="off" /></div>
    <div className="pair"><Field id="l-email" name="email" type="email" label={say('Email', 'البريد الإلكتروني')} defaultValue={e?.email} maxLength={200} dir="ltr" autoComplete="off" /><Field id="l-phone" name="phone" label={say('Phone with country code', 'الهاتف مع رمز البلد')} defaultValue={e?.phone ?? ''} maxLength={40} dir="ltr" autoComplete="off" /></div>
    <div className="pair"><SelectField id="l-country" name="country" label={say('Country', 'البلد')} empty={say('Not known', 'غير معروف')} options={countryOptions(lang)} defaultValue={e?.country && e.country.length === 2 ? e.country : ''} /><SelectField id="l-owner" name="owner" label={say('Responsible staff', 'الموظف المسؤول')} empty={say('Nobody', 'لا أحد')} options={staff} defaultValue={e ? e.ownerId ?? '' : me} /></div>
    <div className="pair"><Field id="l-value" name="value" label={say('Expected value', 'القيمة المتوقعة')} optional={optional} defaultValue={e?.value ?? ''} inputMode="decimal" maxLength={20} dir="ltr" autoComplete="off" /><SelectField id="l-cur" name="currency" label={say('Currency', 'العملة')} options={Object.entries(currencies).map(([k, v]) => [k, v[lang]])} defaultValue={e?.currency ?? 'GBP'} /></div>
    {companies && <SelectField id="l-company" name="providerId" label={say('Company file, once it has one', 'ملف الشركة، بعد فتحه')} empty={say('None yet', 'لا يوجد بعد')} options={companies} defaultValue={e?.providerId ?? ''} />}
    {!e && <AreaField id="l-msg" name="message" label={say('What are they looking for?', 'ماذا يريد؟')} optional={optional} rows={3} maxLength={4000} />}</ActionForm>;
}
