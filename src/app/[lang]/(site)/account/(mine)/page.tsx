import Link from 'next/link';
import { Rows } from '@/components/ui';
import { countryName } from '@/content/countries';
import { requireClient } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';

export const generateMetadata = async ({ params }: PageParams) => ({ title: (await read(params)).ar ? 'حسابي' : 'My account' });
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const { user, organisation: o } = await requireClient(lang);
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say(`Welcome, ${user.name}`, `مرحباً ${user.name}`)}</h1>
      <div className="split lean">
        <div className="stack">
          <h2 className="mid">{say('Accreditation', 'الاعتماد')}</h2>
          <p><span className="status plainly">{say('No active accreditation', 'لا يوجد اعتماد سارٍ')}</span></p>
          <p>{say('Your email is confirmed and your account is open. That is separate from accreditation, which needs an application and an independent decision.', 'بريدك مؤكد وحسابك مفتوح. وهذا منفصل عن الاعتماد الذي يحتاج إلى طلب وقرار مستقل.')}</p>
        </div>
        <div className="frame"><div className="in stack">
          <h2 className="mid">{say('Next: collect your evidence', 'الخطوة التالية: اجمع أدلتك')}</h2>
          <p>{say('Online applications will open here soon. Preparing now means you can apply without delay.', 'سيُفتح تقديم الطلبات من هنا قريباً. التجهيز من الآن يتيح لك التقديم من دون تأخير.')}</p>
          <div className="actions"><Link className="btn" href={`/${lang}/readiness`}>{say('Open the evidence checklist', 'افتح قائمة الأدلة')}</Link><Link className="btn line" href={`/${lang}/contact?type=quotation`}>{say('Request a quotation', 'اطلب عرض سعر')}</Link></div>
        </div></div>
      </div>
      <h2 className="mid" style={{ margin: '3.5rem 0 1rem' }}>{say('Your details', 'بياناتك')}</h2>
      <Rows rows={[
        [say('Name', 'الاسم'), <bdi key="n">{o.legalName}</bdi>],
        [say('Account type', 'نوع الحساب'), o.kind === 'organisation' ? say('Organisation', 'مؤسسة') : say('Individual', 'فرد')],
        [say('Country', 'البلد'), countryName(o.country, lang)],
        [say('Email', 'البريد الإلكتروني'), <bdi key="e">{user.email}</bdi>],
      ]} />
      <p style={{ marginTop: '1.2rem' }}><Link href={`/${lang}/account/profile`}>{say('See or change your details', 'عرض بياناتك أو تعديلها')}</Link></p>
    </div></section>
  );
}
