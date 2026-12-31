import type { T } from '@/lib/i18n';
const x = (en: string, ar: string): T => ({ en, ar });
type Link = { href: string; label: T };
export type Guide = { title: T; lead: T; sections: { h: T; p?: T[]; list?: T[]; link?: Link }[]; end: { h: T; p: T; links: Link[] } };

/** Client guidance drawn from policies ICPD-008, 010 to 014, 018, 019, 021 and 022. */
export const guides: Record<'who' | 'after' | 'complaints' | 'learners', Guide> = {
  who: {
    title: x('Who can apply', 'من يمكنه التقديم'),
    lead: x('Organisations, sole traders and individual professionals, in the UK or abroad.', 'المؤسسات وأصحاب الأعمال الفردية والمهنيون الأفراد، داخل المملكة المتحدة وخارجها.'),
    sections: [
      { h: x('What we need from every applicant', 'ما نحتاجه من كل متقدم'), list: [
        x('Your accurate legal or professional identity', 'هويتك القانونية أو المهنية الصحيحة'),
        x('A contact person authorised to act for you', 'شخص تواصل مخوّل بالتصرف نيابة عنك'),
        x('A clear description of what you teach or run', 'وصف واضح لما تدرّسه أو تنظمه'),
        x('Proof that you operate lawfully, where your country requires it', 'إثبات ممارسة النشاط بشكل قانوني إذا كان بلدك يشترط ذلك'),
        x('Ownership of the materials, or permission to use them', 'ملكية المواد أو إذن باستخدامها'),
        x('Teaching staff with suitable qualifications', 'كادر تدريبي بمؤهلات مناسبة'),
        x('A declaration of any regulatory sanctions or conflicts of interest', 'الإفصاح عن أي عقوبات تنظيمية أو تضارب مصالح'),
      ] },
      { h: x('If you are outside the UK', 'إذا كنت خارج المملكة المتحدة'), p: [x('You do not need a UK company. We consider equivalent registration and qualifications from your own country on their substance.', 'لا تحتاج إلى شركة بريطانية. ننظر في التسجيل والمؤهلات المعادلة من بلدك بحسب مضمونها.'), x('Professional bodies in your country may have their own rules on accepting CPD, so ask them before you rely on it.', 'قد تكون للهيئات المهنية في بلدك قواعدها الخاصة لقبول CPD، فاسألها قبل الاعتماد عليه.')] },
      { h: x('What cannot be accredited', 'ما لا يمكن اعتماده'), list: [
        x('Events that only promote a product or entertain', 'فعاليات هدفها الترويج لمنتج أو الترفيه فقط'),
        x('Activities with no clear learning purpose', 'أنشطة بلا غرض تعليمي واضح'),
        x('Material you have no right to use', 'مواد لا تملك حق استخدامها'),
        x('A whole organisation in one approval. We accredit named activities.', 'مؤسسة كاملة بموافقة واحدة؛ فنحن نعتمد أنشطة محددة بالاسم'),
      ] },
      { h: x('If you need an adjustment', 'إذا كنت تحتاج إلى تسهيلات'), p: [x('Tell us if a disability or access need makes any step difficult. We will look for a reasonable adjustment that keeps the assessment fair.', 'أخبرنا إذا كانت إعاقة أو حاجة خاصة تجعل أي خطوة صعبة، وسنبحث عن تسهيل معقول يحافظ على عدالة التقييم.')], link: { href: '/contact?type=question', label: x('Ask for an adjustment', 'اطلب تسهيلاً') } },
    ],
    end: { h: x('Ready to prepare?', 'هل أنت جاهز للتحضير؟'), p: x('Choose your category and see the evidence it needs.', 'اختر فئتك واطلع على الأدلة التي تحتاجها.'), links: [{ href: '/readiness', label: x('Open the evidence checklist', 'افتح قائمة الأدلة') }, { href: '/accreditation', label: x('Compare the categories', 'قارن بين الفئات') }] },
  },
  after: {
    title: x('After you are accredited', 'بعد حصولك على الاعتماد'),
    lead: x('How long it lasts, what you may say, what to tell us and how to renew.', 'مدة الاعتماد، وما يمكنك قوله، وما عليك إخبارنا به، وكيفية التجديد.'),
    sections: [
      { h: x('How long it lasts', 'مدة الاعتماد'), p: [x('Usually 12 months. The exact start and end dates are on your certificate and the public record.', 'عادةً 12 شهراً. ويظهر تاريخا البدء والانتهاء بدقة في شهادتك وفي السجل العام.')] },
      { h: x('Using the mark', 'استخدام العلامة'), p: [x('Use only the artwork we supply, beside the accredited activity and with its reference. Do not recolour or alter it, use it as your own logo or pass it to a partner. If your licence asks for it, send us your first design for approval before you publish.', 'استخدم التصميم الذي نزوّدك به فقط، بجانب النشاط المعتمد ومع رقمه المرجعي. لا تغيّر ألوانه أو شكله، ولا تستخدمه شعاراً لك، ولا تمنحه لشريك. وإذا اشترط ترخيصك ذلك، فأرسل إلينا أول تصميم للموافقة عليه قبل النشر.')], link: { href: '/resources#claims', label: x('See wording you can use', 'اطلع على صياغة يمكنك استخدامها') } },
      { h: x('Tell us before you change', 'أخبرنا قبل أن تغيّر'), list: [
        x('Learning outcomes or core content', 'مخرجات التعلّم أو المحتوى الأساسي'),
        x('How the activity is delivered, or how long it takes', 'طريقة تقديم النشاط أو مدته'),
        x('The assessment or the award title', 'التقييم أو مسمى الشهادة'),
        x('Key trainers or the owner of the activity', 'المدربون الرئيسيون أو مالك النشاط'),
      ], link: { href: '/contact?type=question', label: x('Tell us about a change', 'أبلغنا عن تغيير') } },
      { h: x('Checks during the term', 'المتابعة خلال المدة'), p: [x('We may sample documents, observe delivery or look at learner feedback. Keep your attendance and completion evidence so that you can show it.', 'قد نراجع عينات من المستندات أو نلاحظ التنفيذ أو نطلع على آراء المتعلمين. احتفظ بأدلة الحضور والإكمال لتقديمها عند الطلب.')] },
      { h: x('Renewing', 'التجديد'), p: [x('Renewal is not automatic. Have these ready before your end date:', 'التجديد ليس تلقائياً. جهّز ما يلي قبل تاريخ الانتهاء:')], list: [
        x('Your current syllabus and learning outcomes', 'المنهج ومخرجات التعلّم الحالية'),
        x('Changes to delivery or trainers', 'التغييرات في التقديم أو المدربين'),
        x('Summaries of attendance, completion and feedback', 'ملخصات الحضور والإكمال والتغذية الراجعة'),
        x('Complaints received and what you did about them', 'الشكاوى التي وردتك وما اتخذته بشأنها'),
      ] },
      { h: x('If accreditation ends', 'إذا انتهى الاعتماد'), p: [x('When accreditation expires, is suspended or is withdrawn, stop describing the activity as currently accredited and remove the mark from new marketing. The public record shows the new status.', 'عند انتهاء الاعتماد أو تعليقه أو سحبه، توقف عن وصف النشاط بأنه معتمد حالياً، وأزل العلامة من المواد التسويقية الجديدة. ويعرض السجل العام الحالة الجديدة.'), x('Certificates that were properly issued to learners while the activity was accredited do not become invalid because of this.', 'أما الشهادات التي صدرت للمتعلمين بشكل صحيح أثناء سريان الاعتماد فلا تصبح باطلة بسبب ذلك.')] },
    ],
    end: { h: x('Is your term ending soon?', 'هل اقتربت نهاية المدة؟'), p: x('Send us your reference and we will explain what to prepare.', 'أرسل لنا رقمك المرجعي ونوضح لك ما عليك تجهيزه.'), links: [{ href: '/contact?type=renewal', label: x('Ask about renewal', 'اسأل عن التجديد') }] },
  },
  complaints: {
    title: x('Complaints and appeals', 'الشكاوى والتظلّمات'),
    lead: x('Tell us when something has gone wrong. You do not need to be a client to complain.', 'أخبرنا إذا حدث خطأ ما. ولا يشترط أن تكون عميلاً لتقديم شكوى.'),
    sections: [
      { h: x('Make a complaint', 'تقديم شكوى'), p: [x('Use this for delays, staff or assessor conduct, access problems, certificates or misleading claims about our accreditation.', 'للتأخير أو سلوك الموظفين أو المقيّمين أو صعوبات الوصول أو الشهادات أو الادعاءات المضللة عن اعتمادنا.')], list: [
        x('Say what happened, when, and what you would like us to do', 'اذكر ما حدث ومتى وما الذي تريد أن نفعله'),
        x('Give the accreditation reference if you have it', 'اذكر الرقم المرجعي للاعتماد إن توفر'),
        x('Leave out sensitive personal details we do not need', 'لا تذكر بيانات شخصية حساسة لا نحتاجها'),
      ], link: { href: '/contact?type=complaint', label: x('Send a complaint', 'أرسل شكوى') } },
      { h: x('How we handle it', 'كيف نتعامل معها'), p: [x('We record your complaint and give it to someone who is not its subject. Everyone concerned can respond, and you receive an answer with reasons. If you disagree, you can ask for one internal review by a different person.', 'نسجل الشكوى ونحيلها إلى شخص ليس طرفاً فيها. ويحق لجميع المعنيين الرد، ثم تتلقى جواباً مسبباً. وإذا لم توافق عليه، يمكنك طلب مراجعة داخلية واحدة يجريها شخص آخر.')] },
      { h: x('Appeal a decision', 'التظلّم من قرار'), p: [x('An appeal asks for an accreditation decision to be looked at again. You can appeal because of:', 'التظلّم طلب لإعادة النظر في قرار اعتماد. ويمكنك تقديمه بسبب:')], list: [
        x('A serious mistake in the procedure', 'خطأ جسيم في الإجراءات'),
        x('The wrong use of a published standard', 'تطبيق خاطئ لمعيار منشور'),
        x('An important factual error', 'خطأ مهم في الوقائع'),
        x('A conflict of interest that was not managed', 'تضارب مصالح لم تتم معالجته'),
        x('Relevant evidence that was overlooked', 'أدلة ذات صلة تم إغفالها'),
        x('A sanction out of proportion to the problem', 'عقوبة لا تتناسب مع المشكلة'),
      ], link: { href: '/contact?type=appeal', label: x('Send an appeal', 'أرسل تظلّماً') } },
      { h: x('Who hears an appeal', 'من ينظر في التظلّم'), p: [x('Someone who took no part in the assessment or the decision. Include the decision reference, your grounds and your evidence, and send it as soon as you can. The original decision normally stands while the appeal is considered.', 'شخص لم يشارك في التقييم أو القرار. أرفق مرجع القرار وأسباب تظلّمك وأدلتك، وأرسله في أقرب وقت. ويبقى القرار الأصلي سارياً في العادة أثناء النظر في التظلّم.')] },
      { h: x('Your legal rights', 'حقوقك القانونية'), p: [x('Using these routes does not take away your legal rights. For personal data, you can also complain to the Information Commissioner’s Office at ico.org.uk.', 'لا يؤثر استخدام هذه الطرق في حقوقك القانونية. وفيما يخص البيانات الشخصية، يمكنك أيضاً تقديم شكوى إلى مكتب مفوض المعلومات عبر ico.org.uk.')] },
    ],
    end: { h: x('Seen a doubtful claim?', 'رأيت ادعاءً مشكوكاً فيه؟'), p: x('Check the reference first, then report anything that does not match.', 'تحقق من الرقم المرجعي أولاً، ثم أبلغنا عن أي عدم تطابق.'), links: [{ href: '/verify', label: x('Check a reference', 'تحقّق من رقم مرجعي') }, { href: '/contact?type=record', label: x('Report a claim', 'أبلغ عن ادعاء') }] },
  },
  learners: {
    title: x('For learners and employers', 'للمتعلمين وأصحاب العمل'),
    lead: x('How to check a course before you book it, and how to read a CPD certificate.', 'كيف تتحقق من دورة قبل التسجيل فيها، وكيف تقرأ شهادة CPD.'),
    sections: [
      { h: x('What CPD is', 'ما هو CPD'), p: [x('Continuing professional development is the learning you do to keep your professional knowledge and skills up to date. It can be a course, a conference, a workshop or guided online study.', 'التطوير المهني المستمر هو التعلّم الذي تقوم به لتبقى معارفك ومهاراتك المهنية محدّثة. وقد يكون دورة أو مؤتمراً أو ورشة أو دراسة موجّهة عبر الإنترنت.')] },
      { h: x('Before you book', 'قبل التسجيل'), list: [
        x('Ask the provider for the accreditation reference', 'اطلب من المزوّد الرقم المرجعي للاعتماد'),
        x('Look it up and compare the title, dates and hours', 'ابحث عنه وقارن العنوان والتواريخ والساعات'),
        x('Check that the status is current', 'تأكد من أن الحالة سارية'),
        x('Ask your professional body or employer whether it accepts this CPD', 'اسأل هيئتك المهنية أو جهة عملك هل تقبل هذا النوع من CPD'),
      ], link: { href: '/verify', label: x('Check a reference', 'تحقّق من رقم مرجعي') } },
      { h: x('What a certificate tells you', 'ماذا تخبرك الشهادة'), p: [x('A certificate of attendance shows that someone took part. It does not prove competence unless the learning was properly assessed. The hours on a personal certificate can be lower than the approved maximum, because they reflect what that person attended.', 'تبيّن شهادة الحضور أن الشخص شارك، لكنها لا تثبت الكفاءة ما لم يُقيَّم التعلّم بشكل سليم. وقد تقل الساعات في شهادة الشخص عن الحد الأقصى المعتمد لأنها تعكس ما حضره فعلاً.')] },
      { h: x('If you hire or train staff', 'إذا كنت توظف أو تدرّب موظفين'), p: [x('Our record confirms the activity, not the person. To confirm that someone completed it, contact the provider that issued the certificate.', 'يؤكد سجلنا النشاط لا الشخص. ولتأكيد إكمال شخص ما للنشاط، تواصل مع المزوّد الذي أصدر الشهادة.')] },
      { h: x('If you lose your certificate', 'إذا فقدت شهادتك'), p: [x('Ask the provider that ran your course. It holds the attendance and completion records.', 'اطلبها من المزوّد الذي نظّم دورتك، فهو يحتفظ بسجلات الحضور والإكمال.')] },
    ],
    end: { h: x('Something does not match?', 'وجدت شيئاً غير متطابق؟'), p: x('Send us the reference and where you saw it. We will look into it.', 'أرسل لنا الرقم المرجعي والمكان الذي رأيته فيه وسنتحقق من الأمر.'), links: [{ href: '/contact?type=record', label: x('Report a problem', 'أبلغ عن مشكلة') }, { href: '/providers', label: x('Browse the directory', 'تصفح الدليل') }] },
  },
};
