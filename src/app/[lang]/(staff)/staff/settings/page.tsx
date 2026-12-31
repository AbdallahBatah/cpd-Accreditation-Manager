import { saveAccountsMode, saveContact, sendTest } from '@/actions/content';
import { ActionForm, Field } from '@/components/ActionForm';
import { requireStaff } from '@/lib/access';
import { accountsMode } from '@/lib/accounts';
import { syncContent } from '@/lib/content';
import { words } from '@/lib/form';
import { mailReady } from '@/lib/mail';
import { read, type PageParams } from '@/lib/page';
import { scanReady } from '@/lib/scan';
import { site } from '@/lib/site';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/settings');
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { full } = await requireStaff(lang, ['administration', 'system']);
  await syncContent(true);
  const mode = await accountsMode();
  const modes = [
    ['closed', say('Closed', 'مغلقة'), say('No client can sign in. Staff are not affected.', 'لا يستطيع أي عميل الدخول، ولا يتأثر الموظفون.')],
    ['invited', say('By invitation', 'بالدعوة فقط'), say('Only people you send a link to can open an account.', 'لا يفتح حساباً إلا من ترسل إليه رابطاً.')],
    ['open', say('Open to everyone', 'مفتوحة للجميع'), mailReady() ? say('Anyone can register from the website.', 'يمكن لأي شخص التسجيل من الموقع.') : say('Not available until email is set up.', 'غير متاح حتى تُضبط إعدادات البريد.')],
  ];
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Settings', 'الإعدادات')}</h1>
      <div className="group"><div className="stack"><h2>{say('Contact details', 'بيانات التواصل')}</h2><p className="muted">{say('Shown on the website. An empty box is not shown.', 'تظهر على الموقع، ولا تظهر الخانة الفارغة.')}</p></div>
        <ActionForm action={saveContact.bind(null, lang)} submit={say('Save', 'حفظ')} busy="…">
          <div className="pair"><Field name="email" type="email" label={say('Email', 'البريد الإلكتروني')} defaultValue={site.email} dir="ltr" maxLength={200} /><Field name="phone" label={say('Phone', 'الهاتف')} defaultValue={site.phone} dir="ltr" maxLength={40} /></div>
          <Field name="registeredOffice" label={say('Registered office', 'المكتب المسجل')} defaultValue={site.registeredOffice} dir="auto" maxLength={300} />
        </ActionForm></div>
      <div className="group"><h2>{say('Client accounts', 'حسابات العملاء')}</h2>
        {full ? <ActionForm action={saveAccountsMode.bind(null, lang)} submit={say('Save', 'حفظ')} busy="…"><div className="choices" style={{ marginBottom: '1.3rem' }}>{modes.map(([v, name, text]) => <label key={v} className="choice"><input type="radio" name="accounts" value={v} defaultChecked={mode === v} disabled={v === 'open' && !mailReady()} /><span><b>{name}</b><br />{text}</span></label>)}</div></ActionForm>
          : <p>{modes.find(([v]) => v === mode)?.[1]}. {say('Only someone with full access can change this.', 'لا يغيّر هذا إلا من يملك الصلاحية الكاملة.')}</p>}</div>
      <div className="group"><h2>{say('Services', 'الخدمات')}</h2><ul className="plain-list">
        <li><b>{say('Sending email', 'إرسال البريد')}</b>: {mailReady() ? say('set up', 'مُعدّ') : say('not set up. Links are shared by copying, WhatsApp or your own email.', 'غير مُعدّ. تُرسل الروابط بالنسخ أو واتساب أو بريدك الخاص.')}{mailReady() && <ActionForm compact action={sendTest.bind(null, lang)} submit={say('Send me a test message', 'أرسل لي رسالة تجربة')} busy="…" className="btn line" />}</li>
        <li><b>{say('Checking uploaded files', 'فحص الملفات المرفوعة')}</b>: {scanReady() ? say('set up', 'مُعدّ') : say('not set up, so clients cannot upload files yet.', 'غير مُعدّ، ولذلك لا يستطيع العملاء رفع الملفات بعد.')}</li>
      </ul></div>
    </div></section>
  );
}
