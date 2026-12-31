import Link from 'next/link';
import { HoursCalculator } from '@/components/HoursCalculator';
import { PageHead, Rows } from '@/components/ui';
import { services } from '@/content/services';
import { pageMeta } from '@/lib/meta';
import { read, type PageParams } from '@/lib/page';

const title = { en: 'CPD hours and resources', ar: 'ساعات CPD والموارد' };
const lead = { en: 'Work out your learning hours, prepare your evidence and describe your accreditation correctly.', ar: 'احسب ساعات التعلّم، وجهّز أدلتك، وصف اعتمادك بشكل صحيح.' };
export const generateMetadata = async ({ params }: PageParams) => pageMeta((await params).lang, '/resources', title, lead);

export default async function Page({ params }: PageParams) {
  const { lang, L } = await read(params);
  return (
    <>
      <PageHead lang={lang} title={title} lead={lead} />
      <section className="band" id="hours"><div className="wrap">
        <div className="head"><h2>{L({ en: 'CPD hours calculator', ar: 'حاسبة ساعات CPD' })}</h2>
          <p>{L({ en: 'One CPD hour is 60 minutes of structured learning. Add up the minutes first. Only the final total is rounded, down to the nearest quarter of an hour.', ar: 'ساعة CPD الواحدة هي 60 دقيقة من التعلّم المنظم. اجمع الدقائق أولاً، ثم يُقرَّب المجموع النهائي وحده إلى أقرب ربع ساعة أدنى.' })}</p></div>
        <HoursCalculator lang={lang} />
      </div></section>
      <section className="band wash"><div className="wrap split lean">
        <div><h2>{L({ en: 'Evidence checklists', ar: 'قوائم الأدلة' })}</h2><p>{L({ en: 'One for each category. Tick items off on screen or print the list.', ar: 'قائمة لكل فئة. حدد البنود على الشاشة أو اطبع القائمة.' })}</p></div>
        <ul className="plain">{services.map((s) => <li key={s.slug}><Link href={`/${lang}/readiness?category=${s.slug}`}>{s.name[lang]}</Link></li>)}</ul>
      </div></section>
      <section className="band" id="claims"><div className="wrap split">
        <div><h2>{L({ en: 'Describing your accreditation', ar: 'كيف تصف اعتمادك' })}</h2>
          <p>{L({ en: 'Name the activity, not the whole organisation, and keep the details identical to the public record. A safe pattern is:', ar: 'اذكر النشاط لا المؤسسة كلها، واجعل التفاصيل مطابقة للسجل العام. وهذه صيغة آمنة:' })}</p>
          <div className="frame" style={{ marginTop: '1.4rem' }}><div className="in"><p>{L({
            en: '[Activity name] is accredited by International CPD for [approved number] CPD hours. Reference [number], valid until [date].',
            ar: '[اسم النشاط] معتمد من International CPD بعدد [العدد المعتمد] ساعة CPD. الرقم المرجعي [الرقم]، سارٍ حتى [التاريخ].',
          })}</p></div></div></div>
        <div><h2>{L({ en: 'Claims to avoid', ar: 'ادعاءات ينبغي تجنّبها' })}</h2>
          <ul className="stars">
            <li>{L({ en: 'That all your courses are accredited when only some are', ar: 'أن جميع دوراتك معتمدة بينما المعتمد بعضها فقط' })}</li>
            <li>{L({ en: 'That the UK government, Ofqual or UKAS has approved you', ar: 'أن الحكومة البريطانية أو Ofqual أو UKAS وافقت عليك' })}</li>
            <li>{L({ en: 'That your certificate is recognised everywhere or guarantees a job', ar: 'أن شهادتك معترف بها في كل مكان أو تضمن وظيفة' })}</li>
            <li>{L({ en: 'That you are accredited while your application is still being assessed', ar: 'أنك معتمد بينما طلبك ما زال قيد التقييم' })}</li>
            <li>{L({ en: 'That attendance alone proves someone is competent', ar: 'أن الحضور وحده يثبت كفاءة الشخص' })}</li>
          </ul></div>
      </div></section>
      <section className="band wash"><div className="wrap split lean">
        <h2>{L({ en: 'Terms we use', ar: 'المصطلحات التي نستخدمها' })}</h2>
        <Rows rows={[
          [L({ en: 'CPD', ar: 'CPD' }), L({ en: 'Continuing professional development: learning that keeps your professional knowledge and skills up to date.', ar: 'التطوير المهني المستمر: التعلّم الذي يبقي معارفك ومهاراتك المهنية محدّثة.' })],
          [L({ en: 'Accreditation', ar: 'الاعتماد' }), L({ en: 'Our private approval of one identified activity against our standard.', ar: 'موافقتنا الخاصة على نشاط محدد وفق معيارنا.' })],
          [L({ en: 'Provider', ar: 'المزوّد' }), L({ en: 'The organisation responsible for the activity.', ar: 'المؤسسة المسؤولة عن النشاط.' })],
          [L({ en: 'Trainer certification', ar: 'اعتماد المدرب' }), L({ en: 'A personal award for an individual. It does not cover courses.', ar: 'شهادة شخصية للفرد، ولا تشمل الدورات.' })],
          [L({ en: 'Regulated qualification', ar: 'المؤهل المنظَّم' }), L({ en: 'A qualification recognised within a legal framework. CPD accreditation is something different.', ar: 'مؤهل معترف به ضمن إطار قانوني، وهو يختلف عن اعتماد CPD.' })],
        ]} />
      </div></section>
    </>
  );
}
