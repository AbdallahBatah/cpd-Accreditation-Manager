import Link from 'next/link';
import { PageHead } from '@/components/ui';
import { pageMeta } from '@/lib/meta';
import { read, type PageParams } from '@/lib/page';

const title = { en: 'Trainer certification', ar: 'اعتماد المدربين' };
const lead = { en: 'A personal award for people who teach, based on what you know and how you perform in front of learners.', ar: 'شهادة شخصية لمن يمارسون التدريب، تقوم على معرفتك وأدائك أمام المتعلمين.' };
export const generateMetadata = async ({ params }: PageParams) => pageMeta((await params).lang, '/trainer-certification', title, lead);

const competences = [
  { en: 'Ethical and inclusive practice', ar: 'ممارسة أخلاقية وشاملة للجميع' },
  { en: 'Finding out what learners need', ar: 'تحديد احتياجات المتعلمين' },
  { en: 'Writing outcomes that can be measured', ar: 'صياغة مخرجات قابلة للقياس' },
  { en: 'Session design for adult learners', ar: 'تصميم جلسات لتعليم الكبار' },
  { en: 'Clear communication', ar: 'التواصل الواضح' },
  { en: 'Engaging and guiding a group', ar: 'إشراك المجموعة وتوجيهها' },
  { en: 'Assessment and feedback', ar: 'التقييم والتغذية الراجعة' },
  { en: 'Improving through reflection', ar: 'التحسّن من خلال التأمل' },
];

export default async function Page({ params }: PageParams) {
  const { lang, L } = await read(params);
  return (
    <>
      <PageHead lang={lang} title={title} lead={lead} />
      <section className="band">
        <div className="wrap">
          <div className="head"><h2>{L({ en: 'Two routes to the same standard', ar: 'مساران إلى المعيار نفسه' })}</h2>
            <p className="lead">{L({ en: 'Your starting point decides the route. The final criteria are the same for both.', ar: 'تحدد نقطة انطلاقك المسار المناسب، والمعايير النهائية واحدة في الحالتين.' })}</p></div>
          <div className="split">
            <div className="frame"><div className="in">
              <h3>{L({ en: 'Route A: you have completed a Training of Trainers course', ar: 'المسار أ: أكملت دورة تدريب مدربين (TOT)' })}</h3>
              <ul className="stars">
                <li>{L({ en: 'Submit proof of the course: provider, dates, syllabus and hours', ar: 'قدّم إثبات الدورة: الجهة والتواريخ والمنهج والساعات' })}</li>
                <li>{L({ en: 'Study our learning material and take the online exam', ar: 'ادرس مادتنا التعليمية واجتز الاختبار عبر الإنترنت' })}</li>
                <li>{L({ en: 'Show your teaching in a recording, a live observation or a verified portfolio', ar: 'أثبت أداءك التدريبي بتسجيل أو ملاحظة مباشرة أو ملف أعمال موثّق' })}</li>
              </ul>
            </div></div>
            <div className="frame"><div className="in">
              <h3>{L({ en: 'Route B: you want to train with International CPD', ar: 'المسار ب: تريد التدرّب مع International CPD' })}</h3>
              <ul className="stars">
                <li>{L({ en: 'Attend the trainer development programme', ar: 'احضر برنامج تطوير المدربين' })}</li>
                <li>{L({ en: 'Submit a session plan and a learner assessment of your own', ar: 'قدّم خطة جلسة وأداة تقييم للمتعلمين من إعدادك' })}</li>
                <li>{L({ en: 'Teach an observed session', ar: 'قدّم جلسة تدريبية تحت الملاحظة' })}</li>
              </ul>
              <p style={{ marginTop: '1.2rem' }}>{L({ en: 'Contact us to ask when the next programme runs.', ar: 'تواصل معنا لمعرفة موعد البرنامج القادم.' })}</p>
            </div></div>
          </div>
        </div>
      </section>
      <section className="band wash">
        <div className="wrap split lean">
          <div><h2>{L({ en: 'What you need to demonstrate', ar: 'ما الذي عليك إثباته' })}</h2>
            <p>{L({ en: 'Attendance or an exam result is not enough by itself. A reviewer looks at your practice, and an independent person makes the decision.', ar: 'لا يكفي الحضور أو نتيجة الاختبار وحدهما. ينظر مراجع في أدائك، ويتخذ القرار شخص مستقل.' })}</p></div>
          <ul className="plain">{competences.map((c) => <li key={c.en}>{c[lang]}</li>)}</ul>
        </div>
      </section>
      <section className="band">
        <div className="wrap split">
          <div><h2>{L({ en: 'What the award lets you say', ar: 'ماذا يتيح لك الاعتماد' })}</h2><p>{L({ en: 'That you hold a current International CPD trainer certification, which anyone can check by its reference.', ar: 'أنك حاصل على اعتماد مدرب سارٍ من International CPD، ويمكن لأي شخص التحقق منه برقمه المرجعي.' })}</p></div>
          <div><h2>{L({ en: 'What it does not do', ar: 'ما الذي لا يمنحه' })}</h2><p>{L({ en: 'It does not accredit your courses or let you issue accredited certificates for them. It is not a teaching licence or a regulated qualification.', ar: 'لا يعتمد دوراتك ولا يخوّلك إصدار شهادات معتمدة لها، وليس رخصة تدريس أو مؤهلاً منظَّماً.' })}</p></div>
        </div>
      </section>
      <section className="band on-navy scallop"><div className="wrap">
        <h2>{L({ en: 'Not sure which route fits?', ar: 'لست متأكداً من المسار المناسب؟' })}</h2>
        <p style={{ marginTop: '1rem' }}>{L({ en: 'Tell us about your training background and we will point you to the right one.', ar: 'أخبرنا عن خلفيتك التدريبية وسنرشدك إلى المسار المناسب.' })}</p>
        <div className="actions"><Link className="btn" href={`/${lang}/contact?type=question&service=trainer-certification`}>{L({ en: 'Ask about certification', ar: 'اسأل عن الاعتماد' })}</Link></div>
      </div></section>
    </>
  );
}
