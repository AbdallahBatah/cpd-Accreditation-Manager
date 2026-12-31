import Link from 'next/link';
import { PageHead, QuoteBand, Rows } from '@/components/ui';
import { stages } from '@/content/stages';
import { pageMeta } from '@/lib/meta';
import { read, type PageParams } from '@/lib/page';

const title = { en: 'How accreditation works', ar: 'كيف يعمل الاعتماد' };
const lead = { en: 'Four stages, each handled by a different role, from your first enquiry to a decision anyone can check.', ar: 'أربع مراحل يتولى كلاً منها دور مختلف، من استفسارك الأول إلى قرار يمكن لأي شخص التحقق منه.' };
export const generateMetadata = async ({ params }: PageParams) => pageMeta((await params).lang, '/how-it-works', title, lead);

export default async function Page({ params }: PageParams) {
  const { lang, L } = await read(params);
  return (
    <>
      <PageHead lang={lang} title={title} lead={lead} />
      <section className="band"><div className="wrap">
        <ol className="steps">{stages.map((s) => (
          <li key={s.title.en}><h2 style={{ fontSize: '1.3rem' }}>{s.title[lang]}<span className="who" style={{ fontWeight: 500 }}>{s.who[lang]}</span></h2>
            <div><p className="lead" style={{ marginBottom: '1rem' }}>{s.short[lang]}</p><ul className="stars">{s.detail.map((d) => <li key={d.en}>{d[lang]}</li>)}</ul></div></li>
        ))}</ol>
      </div></section>
      <section className="band wash"><div className="wrap split lean">
        <div><h2>{L({ en: 'Possible decisions', ar: 'القرارات الممكنة' })}</h2><p>{L({ en: 'You receive the decision in writing. If it is not an approval, we tell you why.', ar: 'تتلقى القرار كتابةً، وإذا لم يكن بالموافقة نوضح لك الأسباب.' })}</p>
          <p><Link href={`/${lang}/complaints-and-appeals`}>{L({ en: 'How to appeal', ar: 'كيفية التظلّم' })}</Link></p></div>
        <Rows rows={[
          [L({ en: 'Approved', ar: 'موافقة' }), L({ en: 'The activity met the criteria. A certificate and a public record follow once the case is complete.', ar: 'استوفى النشاط المعايير. وتصدر الشهادة والسجل العام بعد اكتمال الملف.' })],
          [L({ en: 'Corrections needed', ar: 'تصحيحات مطلوبة' }), L({ en: 'You put specific points right and we check them. The activity is not accredited yet.', ar: 'تصحح نقاطاً محددة ثم نتحقق منها. ولا يكون النشاط معتمداً بعد.' })],
          [L({ en: 'Deferred', ar: 'مؤجل' }), L({ en: 'We need more evidence or a specialist opinion before deciding.', ar: 'نحتاج إلى أدلة إضافية أو رأي متخصص قبل اتخاذ القرار.' })],
          [L({ en: 'Refused', ar: 'رفض' }), L({ en: 'The activity did not meet the criteria. You can appeal if you have grounds.', ar: 'لم يستوفِ النشاط المعايير. ويمكنك التظلّم إذا توفرت أسبابه.' })],
        ]} />
      </div></section>
      <section className="band" id="fees"><div className="wrap split lean">
        <div><h2>{L({ en: 'Fees and payment', ar: 'الرسوم والدفع' })}</h2><p>{L({ en: 'You see every charge in writing before you commit.', ar: 'تطلع على جميع الرسوم كتابةً قبل أي التزام.' })}</p></div>
        <Rows rows={[
          [L({ en: 'What your quotation says', ar: 'ما يتضمنه عرض السعر' }), L({ en: 'The activities covered, the price and currency, any tax, what is included, payment dates and how long the offer stands.', ar: 'الأنشطة المشمولة والسعر والعملة وأي ضريبة وما يشمله العرض ومواعيد الدفع ومدة سريانه.' })],
          [L({ en: 'What you pay for', ar: 'مقابل ماذا تدفع' }), L({ en: 'An independent assessment. Paying does not guarantee approval.', ar: 'تقييم مستقل. والدفع لا يضمن الموافقة.' })],
          [L({ en: 'Extra work', ar: 'الأعمال الإضافية' }), L({ en: 'Anything beyond the agreed scope is quoted first and starts only when you accept.', ar: 'أي عمل خارج النطاق المتفق عليه يُسعَّر أولاً ولا يبدأ إلا بعد موافقتك.' })],
          [L({ en: 'If you cancel', ar: 'إذا ألغيت الطلب' }), L({ en: 'Write to us. A refund depends on your agreement, the work already done and your legal rights. Cancelling does not count against you.', ar: 'راسلنا كتابةً. يعتمد الاسترداد على اتفاقيتك والعمل المنجز وحقوقك القانونية. ولا يُحسب الإلغاء ضدك.' })],
        ]} />
      </div></section>
      <section className="band wash"><div className="wrap split">
        <div><h2>{L({ en: 'While you are accredited', ar: 'خلال مدة الاعتماد' })}</h2>
          <p>{L({ en: 'Tell us before you change outcomes, content, trainers, duration, assessment or delivery in a significant way. We may sample your evidence, and we follow up complaints and misleading claims.', ar: 'أخبرنا قبل أي تغيير جوهري في المخرجات أو المحتوى أو المدربين أو المدة أو التقييم أو التقديم. وقد نراجع عينات من أدلتك، ونتابع الشكاوى والادعاءات المضللة.' })}</p></div>
        <div><h2>{L({ en: 'When the term ends', ar: 'عند انتهاء المدة' })}</h2>
          <p>{L({ en: 'Renewal needs up-to-date evidence and a new decision. If the accreditation lapses, the public record shows it as expired and you stop using the mark for that activity.', ar: 'يتطلب التجديد أدلة محدّثة وقراراً جديداً. وإذا انتهى الاعتماد يظهر ذلك في السجل العام، وتتوقف عن استخدام العلامة لذلك النشاط.' })}</p></div>
      </div>
        <div className="wrap actions"><Link className="btn line" href={`/${lang}/after-accreditation`}>{L({ en: 'More about life after accreditation', ar: 'المزيد عمّا بعد الاعتماد' })}</Link><Link className="btn line" href={`/${lang}/who-can-apply`}>{L({ en: 'Who can apply', ar: 'من يمكنه التقديم' })}</Link></div>
      </section>
      <QuoteBand lang={lang} />
    </>
  );
}
