import Link from 'next/link';
import { Explorer } from '@/components/Explorer';
import { SealField } from '@/components/SealField';
import { Lookup, QuoteBand, Rows } from '@/components/ui';
import { faqs } from '@/content/faq';
import { services } from '@/content/services';
import { stages } from '@/content/stages';
import { asLang, pick } from '@/lib/i18n';
import { pageMeta } from '@/lib/meta';

type P = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: P) {
  const { lang } = await params;
  const m = pageMeta(lang, '', { en: 'International CPD | Private CPD accreditation from the UK', ar: 'International CPD | اعتماد خاص للتطوير المهني المستمر من بريطانيا' }, {
    en: 'Evidence-led accreditation for courses, conferences, professional programmes and learning platforms, with independent human decisions.',
    ar: 'اعتماد قائم على الأدلة للدورات والمؤتمرات والبرامج المهنية ومنصات التعلّم، بقرارات بشرية مستقلة.',
  });
  return { ...m, title: { absolute: m.title as string } };
}

export default async function Home({ params }: P) {
  const lang = asLang((await params).lang);
  const L = pick(lang);
  return (
    <>
      <section className="hero">
        <SealField pauseLabel={L({ en: 'Pause motion', ar: 'إيقاف الحركة' })} playLabel={L({ en: 'Play motion', ar: 'تشغيل الحركة' })} />
        <div className="wrap">
          <div data-hero-copy>
            <h1>{L({ en: 'More than a badge. A complete accreditation partnership.', ar: 'أكثر من شارة. شراكة اعتماد متكاملة.' })}</h1>
            <p className="lead">{L({
              en: 'International CPD accredits courses, events, professional programmes and learning platforms. We look at the evidence behind your training, and an independent person makes the decision.',
              ar: 'تعتمد International CPD الدورات والفعاليات والبرامج المهنية ومنصات التعلّم. نراجع الأدلة التي يقوم عليها تدريبك، ويتخذ القرار شخص مستقل.',
            })}</p>
            <div className="actions">
              <Link className="btn" href={`/${lang}/contact?type=quotation`}>{L({ en: 'Request a quotation', ar: 'اطلب عرض سعر' })}</Link>
              <a className="btn line" href="#categories" style={{ background: '#fff', color: 'var(--navy)' }}>{L({ en: 'Find your category', ar: 'اعثر على فئتك' })}</a>
            </div>
          </div>
          <div className="seal-slot" data-seal-slot />
        </div>
      </section>

      <section className="verify-strip on-navy scallop" aria-labelledby="v">
        <div className="wrap">
          <div>
            <h2 id="v">{L({ en: 'Seen our mark on a course?', ar: 'رأيت علامتنا على دورة؟' })}</h2>
            <p>{L({ en: 'Enter its reference to see what was accredited and whether it is still current.', ar: 'أدخل رقمها المرجعي لترى ما الذي تم اعتماده وهل ما زال سارياً.' })}</p>
            <p><Link href={`/${lang}/learners`}>{L({ en: 'Advice for learners and employers', ar: 'إرشادات للمتعلمين وأصحاب العمل' })}</Link></p>
          </div>
          <Lookup lang={lang} />
        </div>
      </section>

      <section className="band" id="categories">
        <div className="wrap">
          <div className="head">
            <h2>{L({ en: 'What would you like accredited?', ar: 'ما الذي تريد اعتماده؟' })}</h2>
            <p className="lead">{L({
              en: 'There are nine categories, each with its own standard. You can combine different categories in one application package.',
              ar: 'لدينا تسع فئات، ولكل فئة معيارها الخاص. ويمكنك الجمع بين فئات مختلفة في باقة واحدة.',
            })}</p>
          </div>
          <Explorer lang={lang} services={services} />
        </div>
      </section>

      <section className="band wash">
        <div className="wrap">
          <div className="head">
            <h2>{L({ en: 'The person who assesses never decides', ar: 'من يقيّم لا يقرّر' })}</h2>
            <p className="lead">{L({
              en: 'Your application passes through separate hands, so neither sales nor the assessor can approve it alone. Paying a fee does not buy approval.',
              ar: 'يمر طلبك بأشخاص مختلفين، فلا يستطيع فريق المبيعات ولا المقيّم الموافقة عليه منفرداً. ودفع الرسوم لا يشتري الموافقة.',
            })}</p>
          </div>
          <ol className="steps">
            {stages.map((s) => <li key={s.title.en}><h3>{s.title[lang]}<span className="who">{s.who[lang]}</span></h3><p>{s.short[lang]}</p></li>)}
          </ol>
          <div className="actions"><Link className="btn line" href={`/${lang}/how-it-works`}>{L({ en: 'How it works in detail', ar: 'تفاصيل آلية العمل' })}</Link></div>
        </div>
      </section>

      <section className="band">
        <div className="wrap split">
          <div>
            <h2>{L({ en: 'What the public record shows', ar: 'ماذا يعرض السجل العام' })}</h2>
            <p className="lead">{L({
              en: 'Accreditation covers one named activity, not everything a provider does. The record spells out exactly where it starts and ends.',
              ar: 'يغطي الاعتماد نشاطاً واحداً محدداً بالاسم، لا كل ما تقدمه الجهة. ويوضح السجل حدوده بدقة.',
            })}</p>
            <p>{L({
              en: 'If an accreditation expires, is suspended or is withdrawn, the record says so. It never lists applications that are still being assessed.',
              ar: 'إذا انتهى الاعتماد أو عُلّق أو سُحب، فسيظهر ذلك في السجل. ولا يعرض السجل أبداً طلبات ما زالت قيد التقييم.',
            })}</p>
          </div>
          <div className="frame"><div className="in">
            <Rows tight rows={[
              [L({ en: 'Reference', ar: 'الرقم المرجعي' }), L({ en: 'One number for each accredited activity', ar: 'رقم واحد لكل نشاط معتمد' })],
              [L({ en: 'Provider', ar: 'الجهة المقدِّمة' }), L({ en: 'The organisation that holds the accreditation', ar: 'المؤسسة الحاصلة على الاعتماد' })],
              [L({ en: 'Activity', ar: 'النشاط' }), L({ en: 'The exact title and how it is delivered', ar: 'العنوان الدقيق وطريقة التقديم' })],
              [L({ en: 'CPD hours', ar: 'ساعات CPD' }), L({ en: 'The most a participant can claim', ar: 'الحد الأقصى الذي يمكن للمشارك احتسابه' })],
              [L({ en: 'Dates', ar: 'التواريخ' }), L({ en: 'When it was issued and when it ends', ar: 'تاريخ الإصدار وتاريخ الانتهاء' })],
              [L({ en: 'Status', ar: 'الحالة' }), L({ en: 'Current, expired, suspended or withdrawn', ar: 'سارٍ أو منتهٍ أو معلّق أو مسحوب' })],
            ]} />
          </div></div>
        </div>
      </section>

      <section className="band on-navy scallop">
        <div className="wrap split lean">
          <div>
            <h2>{L({ en: 'Certification for trainers', ar: 'اعتماد المدربين' })}</h2>
            <p>{L({
              en: 'A separate, personal award for people who teach. It recognises your own competence and does not accredit your courses.',
              ar: 'شهادة شخصية منفصلة لمن يمارسون التدريب. تعترف بكفاءتك أنت، ولا تعتمد دوراتك.',
            })}</p>
            <div className="actions"><Link className="btn line" href={`/${lang}/trainer-certification`}>{L({ en: 'Compare the two routes', ar: 'قارن بين المسارين' })}</Link></div>
          </div>
          <div className="split">
            <div><h3>{L({ en: 'You already have trainer training', ar: 'لديك تدريب مدربين سابق' })}</h3><p>{L({ en: 'Show your Training of Trainers evidence, take an online exam and demonstrate your teaching.', ar: 'قدّم إثبات حصولك على تدريب المدربين (TOT)، واجتز اختباراً عبر الإنترنت، وأثبت أداءك التدريبي.' })}</p></div>
            <div><h3>{L({ en: 'You want to train with us', ar: 'تريد التدرّب معنا' })}</h3><p>{L({ en: 'Attend our trainer development programme, submit an assignment and demonstrate your teaching.', ar: 'احضر برنامجنا لتطوير المدربين، وقدّم مهمة تطبيقية، وأثبت أداءك التدريبي.' })}</p></div>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap split lean">
          <div>
            <h2>{L({ en: 'Questions people ask first', ar: 'أول ما يسأل عنه الناس' })}</h2>
            <p><Link href={`/${lang}/faq`}>{L({ en: 'All questions and answers', ar: 'جميع الأسئلة والأجوبة' })}</Link></p>
          </div>
          <div className="faq">{faqs.slice(0, 4).map((f) => <details key={f.q.en}><summary>{f.q[lang]}</summary><p>{f.a[lang]}</p></details>)}</div>
        </div>
      </section>

      <QuoteBand lang={lang} />
    </>
  );
}
