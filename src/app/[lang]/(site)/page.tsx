import Image from 'next/image';
import Link from 'next/link';
import { CategoryIcon } from '@/components/CategoryIcon';
import { SealField } from '@/components/SealField';
import { Lookup } from '@/components/Lookup';
import { QuoteBand } from '@/components/ui';
import { benefits } from '@/content/benefits';
import { faqs } from '@/content/faq';
import { services } from '@/content/services';
import { stages } from '@/content/stages';
import { pageMeta } from '@/lib/meta';
import { read } from '@/lib/page';

type P = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: P) {
  const { lang } = await params;
  const m = await pageMeta(lang, '', { en: 'International CPD | Private CPD accreditation from the UK', ar: 'International CPD | اعتماد خاص للتطوير المهني المستمر من بريطانيا' }, {
    en: 'Evidence-led accreditation for courses, conferences, professional programmes and learning platforms, with independent human decisions.',
    ar: 'اعتماد قائم على الأدلة للدورات والمؤتمرات والبرامج المهنية ومنصات التعلّم، بقرارات بشرية مستقلة.',
  });
  return { ...m, title: { absolute: m.title as string } };
}

export default async function Home({ params }: P) {
  const { lang, L } = await read(params);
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
          <div className="head sides">
            <h2>{L({ en: 'What would you like accredited?', ar: 'ما الذي تريد اعتماده؟' })}</h2>
            <p className="lead">{L({
              en: 'There are nine categories, each with its own standard. You can combine different categories in one application package.',
              ar: 'لدينا تسع فئات، ولكل فئة معيارها الخاص. ويمكنك الجمع بين فئات مختلفة في باقة واحدة.',
            })}</p>
          </div>
          <ul className="nine">
            {services.map((s) => (
              <li key={s.slug}><Link href={`/${lang}/accreditation/${s.slug}`}>
                <CategoryIcon slug={s.slug} />
                <h3>{s.name[lang]}</h3>
                <p>{s.summary[lang]}</p>
              </Link></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band wash">
        <div className="wrap">
          <div className="head sides">
            <h2>{L({ en: 'The person who assesses never decides', ar: 'من يقيّم لا يقرّر' })}</h2>
            <p className="lead">{L({
              en: 'Your application passes through separate hands, so neither sales nor the assessor can approve it alone. Paying a fee does not buy approval.',
              ar: 'يمر طلبك بأشخاص مختلفين، فلا يستطيع فريق المبيعات ولا المقيّم الموافقة عليه منفرداً. ودفع الرسوم لا يشتري الموافقة.',
            })}</p>
          </div>
          <ol className="path">
            {stages.map((s) => <li key={s.title.en}><h3>{s.title[lang]}</h3><p className="who">{s.who[lang]}</p><p>{s.short[lang]}</p></li>)}
          </ol>
          <div className="actions"><Link className="btn line" href={`/${lang}/how-it-works`}>{L({ en: 'How it works in detail', ar: 'تفاصيل آلية العمل' })}</Link></div>
        </div>
      </section>

      <section className="band on-navy scallop">
        <div className="wrap record">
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
            <div className="actions"><Link className="btn line" href={`/${lang}/verify`}>{L({ en: 'Verify an accreditation', ar: 'تحقّق من اعتماد' })}</Link></div>
          </div>
          <div className="paper">
            <Image src="/brand/seal.webp" width={148} height={148} alt="" />
            <h3>{L({ en: 'Each record tells you', ar: 'يخبرك كل سجل بما يلي' })}</h3>
            <dl>
              {([
                [{ en: 'Reference', ar: 'الرقم المرجعي' }, { en: 'One number for each accredited activity', ar: 'رقم واحد لكل نشاط معتمد' }],
                [{ en: 'Provider', ar: 'الجهة المقدِّمة' }, { en: 'The organisation that holds the accreditation', ar: 'المؤسسة الحاصلة على الاعتماد' }],
                [{ en: 'Activity', ar: 'النشاط' }, { en: 'The exact title and how it is delivered', ar: 'العنوان الدقيق وطريقة التقديم' }],
                [{ en: 'CPD hours', ar: 'ساعات CPD' }, { en: 'The most a participant can claim', ar: 'الحد الأقصى الذي يمكن للمشارك احتسابه' }],
                [{ en: 'Dates', ar: 'التواريخ' }, { en: 'When it was issued and when it ends', ar: 'تاريخ الإصدار وتاريخ الانتهاء' }],
                [{ en: 'Status', ar: 'الحالة' }, { en: 'Current, expired, suspended or withdrawn', ar: 'سارٍ أو منتهٍ أو معلّق أو مسحوب' }],
              ]).map(([k, v]) => <div key={k.en}><dt>{L(k)}</dt><dd>{L(v)}</dd></div>)}
            </dl>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div className="head sides">
            <h2>{L({ en: 'What your organisation gains', ar: 'ما الذي تكسبه مؤسستك' })}</h2>
            <p className="lead">{L({ en: 'An external review you can show, and guidance that helps before the decision as well as after it.', ar: 'مراجعة خارجية يمكنك عرضها، وإرشادات تفيدك قبل القرار وبعده.' })}{' '}
              <Link href={`/${lang}/benefits`}>{L({ en: 'All benefits', ar: 'جميع المزايا' })}</Link></p>
          </div>
          <div className="gains">
            {benefits.map((g) => <div key={g.title.en}><h3>{g.title[lang]}</h3><p>{g.intro[lang]}</p><ul className="stars">{g.items.slice(0, 3).map((i) => <li key={i.name.en}>{i.name[lang]}</li>)}</ul></div>)}
          </div>
        </div>
      </section>

      <section className="band on-red">
        <div className="wrap split lean">
          <div>
            <h2>{L({ en: 'Certification for trainers', ar: 'اعتماد المدربين' })}</h2>
            <p>{L({
              en: 'A separate, personal award for people who teach. It recognises your own competence and does not accredit your courses.',
              ar: 'شهادة شخصية منفصلة لمن يمارسون التدريب. تعترف بكفاءتك أنت، ولا تعتمد دوراتك.',
            })}</p>
            <div className="actions"><Link className="btn" href={`/${lang}/trainer-certification`}>{L({ en: 'Compare the two routes', ar: 'قارن بين المسارين' })}</Link></div>
          </div>
          <div className="routes">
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
