import { asc, eq, isNull } from 'drizzle-orm';
import { remindNow, removePackage, savePackage, saveRules } from '@/actions/rules';
import { ActionForm, Field, SelectField } from '@/components/ActionForm';
import { Amount } from '@/components/Money';
import { db } from '@/db';
import { packages, siteSettings } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { words } from '@/lib/form';
import { mailReady } from '@/lib/mail';
import { currencies, pence } from '@/lib/money';
import { read, type PageParams } from '@/lib/page';
import { rules } from '@/lib/rules';
import { staffTitle } from '@/lib/staff-pages';
import { stamp } from '@/lib/stamp';

export const generateMetadata = staffTitle('/rules');
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang); await requireFull(lang);
  const [{ text }, list, [ran]] = await Promise.all([rules(), db().select().from(packages).where(isNull(packages.removedAt)).orderBy(asc(packages.createdAt)), db().select().from(siteSettings).where(eq(siteSettings.key, 'jobsRanAt'))]);
  const optional = say('(optional)', '(اختياري)');
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Packages and rules', 'الباقات والقواعد')}</h1>
      <div className="group" id="reminders"><div className="stack"><h2>{say('Reminders by email', 'التذكير بالبريد')}</h2><p className="muted">{say('Each one is sent once. Empty a box to stop those reminders.', 'يُرسل كل تذكير مرة واحدة. أفرغ الخانة لإيقاف تذكيراتها.')}</p></div><div className="stack">
        {!mailReady() && <p className="notice bad">{say('Email is not switched on, so nothing is sent.', 'البريد غير مفعّل، فلن يُرسل شيء.')}</p>}
        <ActionForm lang={lang} action={saveRules.bind(null, lang, 'days')} submit={say('Save', 'حفظ')} busy="…">
          <Field name="renewDays" label={say('Days before an accreditation ends', 'قبل انتهاء الاعتماد بكم يوم')} hint={say('Such as 90, 30, 10, 7', 'مثل 90، 30، 10، 7')} defaultValue={text.renewDays} maxLength={100} dir="ltr" autoComplete="off" />
          <Field name="soonDays" label={say('Days before a payment is due', 'قبل موعد الدفعة بكم يوم')} defaultValue={text.soonDays} maxLength={100} dir="ltr" autoComplete="off" />
          <Field name="lateDays" label={say('Days after a payment is overdue', 'بعد تأخر الدفعة بكم يوم')} defaultValue={text.lateDays} maxLength={100} dir="ltr" autoComplete="off" /></ActionForm>
        {ran && <p className="muted">{say('Last checked ', 'آخر فحص ')}{stamp(new Date(ran.value), lang)}</p>}
        {mailReady() && <ActionForm compact lang={lang} action={remindNow.bind(null, lang)} submit={say('Check and send now', 'افحص وأرسل الآن')} busy="…" className="btn line" />}</div></div>
      <div className="group" id="referral"><div className="stack"><h2>{say('Referral discount', 'خصم الإحالة')}</h2><p className="muted">{say('Taken off the accreditation or renewal amount on the next invoice of the company that referred others. It counts a referred company once that company has paid. 0 turns it off.', 'يُخصم من مبلغ الاعتماد أو التجديد في الفاتورة التالية للشركة التي أحالت غيرها. تُحسب الشركة المُحالة بعد أن تدفع. الرقم 0 يوقفه.')}</p></div>
        <ActionForm lang={lang} action={saveRules.bind(null, lang, 'referral')} submit={say('Save', 'حفظ')} busy="…">
          <div className="pair"><Field name="referralPercent" label={say('% for each company referred', 'النسبة % عن كل شركة محالة')} defaultValue={text.referralPercent} inputMode="decimal" maxLength={6} dir="ltr" autoComplete="off" /><Field name="referralMax" label={say('Most % on one invoice', 'أقصى نسبة % في الفاتورة')} defaultValue={text.referralMax} inputMode="decimal" maxLength={6} dir="ltr" autoComplete="off" /></div>
          <Field name="welcomePercent" label={say('% off the first invoice of the company that was referred', 'النسبة % من أول فاتورة للشركة المُحالة')} defaultValue={text.welcomePercent} inputMode="decimal" maxLength={6} dir="ltr" autoComplete="off" /></ActionForm></div>
      <div className="group" id="packages"><div className="stack"><h2>{say('Packages', 'الباقات')}</h2><p className="muted">{say('Seen by staff only. Give one to a company from its file.', 'يراها الموظفون فقط. امنح الباقة للشركة من ملفها.')}</p></div><div className="stack">
        {list.length > 0 && <ul className="plain-list">{list.map((k) => <li key={k.id}><b><bdi>{k.name}</bdi></b> <span className="muted">{k.certificates ? say(`${k.certificates} certificates a year`, `${k.certificates} شهادة في السنة`) : say('No limit', 'بلا حد')}{k.perLearner && say(`, ${k.perLearner} for each learner`, `، ${k.perLearner} لكل متدرب`)}{k.courses && say(`, ${k.courses} courses`, `، ${k.courses} دورة`)}{k.people && say(`, ${k.people} learners`, `، ${k.people} متدرب`)}{k.price && <>{say(', ', '، ')}<Amount p={pence(k.price)} currency={k.currency} lang={lang} /></>}</span><ActionForm compact lang={lang} action={removePackage.bind(null, lang, k.id)} submit={say('Remove', 'حذف')} busy="…" className="link-btn" /></li>)}</ul>}
        <details className="add" open={!list.length}><summary>{say('Add a package', 'إضافة باقة')}</summary><ActionForm lang={lang} action={savePackage.bind(null, lang)} submit={say('Add package', 'إضافة الباقة')} busy="…" resetOnOk>
          <Field name="name" label={say('Name', 'الاسم')} maxLength={80} dir="auto" autoComplete="off" />
          <div className="pair"><Field name="certificates" label={say('Certificates a year', 'عدد الشهادات في السنة')} optional={optional} inputMode="numeric" maxLength={7} dir="ltr" autoComplete="off" /><Field name="perLearner" label={say('For each learner', 'لكل متدرب')} optional={optional} inputMode="numeric" maxLength={7} dir="ltr" autoComplete="off" /></div>
          <div className="pair"><Field name="courses" label={say('Courses a year', 'عدد الدورات في السنة')} optional={optional} inputMode="numeric" maxLength={7} dir="ltr" autoComplete="off" /><Field name="people" label={say('Learners a year', 'عدد المتدربين في السنة')} optional={optional} inputMode="numeric" maxLength={7} dir="ltr" autoComplete="off" /></div>
          <div className="pair"><Field name="price" label={say('Price', 'السعر')} optional={optional} inputMode="decimal" maxLength={20} dir="ltr" autoComplete="off" /><SelectField name="currency" label={say('Currency', 'العملة')} options={Object.entries(currencies).map(([k, v]) => [k, v[lang]])} defaultValue="GBP" /></div></ActionForm></details></div></div>
    </div></section>
  );
}
