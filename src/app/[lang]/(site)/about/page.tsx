import { PageHead, QuoteBand, Rows } from '@/components/ui';
import { pageMeta } from '@/lib/meta';
import { read, type PageParams } from '@/lib/page';
import { site } from '@/lib/site';

const title = { en: 'About International CPD', ar: 'عن International CPD' };
const lead = { en: 'We are a private UK company that accredits professional learning on the strength of its evidence.', ar: 'شركة بريطانية خاصة تعتمد التعلّم المهني بناءً على قوة أدلته.' };
export const generateMetadata = async ({ params }: PageParams) => pageMeta((await params).lang, '/about', title, lead);

export default async function Page({ params }: PageParams) {
  const { lang, L } = await read(params);
  return (
    <>
      <PageHead lang={lang} title={title} lead={lead} />
      <section className="band"><div className="wrap split lean">
        <h2>{L({ en: 'Why we work this way', ar: 'لماذا نعمل بهذه الطريقة' })}</h2>
        <div><p className="lead">{L({ en: 'A logo on a certificate should mean that somebody checked. We ask what learners are meant to gain, how they are taught, how learning is assessed and how attendance is proved.', ar: 'ينبغي أن يعني الشعار على الشهادة أن أحداً تحقق فعلاً. لذلك نسأل: ماذا سيكتسب المتعلمون؟ وكيف يُدرَّسون؟ وكيف يُقيَّم تعلّمهم؟ وكيف يُثبت حضورهم؟' })}</p>
          <p>{L({ en: 'We then publish what was approved, in terms narrow enough to be true.', ar: 'ثم ننشر ما تمت الموافقة عليه بعبارات محددة بما يكفي لتكون صحيحة.' })}</p></div>
      </div></section>
      <section className="band wash"><div className="wrap split lean">
        <div><h2>{L({ en: 'How we stay impartial', ar: 'كيف نحافظ على الحياد' })}</h2><p>{L({ en: 'Commercial interests must not influence technical outcomes, so the roles are kept apart.', ar: 'يجب ألا تؤثر المصالح التجارية في النتائج الفنية، لذلك نفصل بين الأدوار.' })}</p></div>
        <Rows rows={[
          [L({ en: 'Administrators', ar: 'الإداريون' }), L({ en: 'Check that applications are complete. They do not judge them.', ar: 'يتأكدون من اكتمال الطلبات ولا يحكمون عليها.' })],
          [L({ en: 'Assessors', ar: 'المقيّمون' }), L({ en: 'Declare any conflict of interest, review the evidence and make a recommendation.', ar: 'يفصحون عن أي تضارب مصالح، ويراجعون الأدلة، ويقدمون توصية.' })],
          [L({ en: 'Decision-makers', ar: 'أصحاب القرار' }), L({ en: 'Approve or refuse, and never decide on an assessment they carried out.', ar: 'يوافقون أو يرفضون، ولا يقررون أبداً بشأن تقييم أجروه بأنفسهم.' })],
          [L({ en: 'Appeal reviewers', ar: 'مراجعو التظلّمات' }), L({ en: 'Look again at a disputed decision, having played no part in it.', ar: 'يعيدون النظر في القرار محل الخلاف من دون أن يكونوا قد شاركوا فيه.' })],
          [L({ en: 'Sales staff', ar: 'فريق المبيعات' }), L({ en: 'Explain the service. They cannot promise or influence approval.', ar: 'يشرحون الخدمة، ولا يمكنهم الوعد بالموافقة أو التأثير فيها.' })],
        ]} />
      </div></section>
      <section className="band"><div className="wrap split">
        <div><h2>{L({ en: 'What our accreditation is not', ar: 'ما ليس عليه اعتمادنا' })}</h2><p>{L({ en: 'It is not a government licence, a regulated qualification, a university award or a licence to practise. It is not UKAS or Ofqual recognition. A professional body or employer may set its own rules on which CPD it accepts, so check with yours.', ar: 'ليس ترخيصاً حكومياً ولا مؤهلاً منظَّماً ولا شهادة جامعية ولا ترخيص مزاولة، وليس اعترافاً من UKAS أو Ofqual. وقد تضع الهيئة المهنية أو جهة العمل قواعدها الخاصة لقبول CPD، فتحقق منها.' })}</p></div>
        <div className="frame"><div className="in"><h3>{L({ en: 'Company details', ar: 'بيانات الشركة' })}</h3>
          <Rows tight rows={[
            [L({ en: 'Registered name', ar: 'الاسم المسجل' }), <bdi key="n">{site.legalName}</bdi>],
            [L({ en: 'Company number', ar: 'رقم الشركة' }), <bdi key="c">{site.companyNumber}</bdi>],
            [L({ en: 'Registered in', ar: 'مكان التسجيل' }), L({ en: 'England and Wales', ar: 'إنجلترا وويلز' })],
            [L({ en: 'Incorporated', ar: 'تاريخ التأسيس' }), L({ en: '12 December 2024', ar: '12 ديسمبر 2024' })],
            ...(site.registeredOffice ? [[L({ en: 'Registered office', ar: 'المكتب المسجل' }), <bdi key="o">{site.registeredOffice}</bdi>] as [string, React.ReactNode]] : []),
          ]} /></div></div>
      </div></section>
      <QuoteBand lang={lang} />
    </>
  );
}
