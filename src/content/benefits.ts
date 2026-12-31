import type { T } from '@/lib/i18n';
const x = (en: string, ar: string): T => ({ en, ar });

/**
 * Taken from the company's register of 32 benefits (deliverable D04, R2).
 * Only benefits that do not rely on a feature still to be built are listed.
 * Add the others here as the platform delivers them.
 */
export const benefits: { title: T; intro: T; items: { name: T; text: T }[] }[] = [
  {
    title: x('Credibility', 'المصداقية'), intro: x('A claim that clients and learners can check for themselves.', 'بيان يستطيع العملاء والمتعلمون التحقق منه بأنفسهم.'),
    items: [
      { name: x('Evidence-led review', 'مراجعة قائمة على الأدلة'), text: x('We look at educational design, delivery, assessment quality and how learning is verified.', 'ننظر في التصميم التعليمي والتنفيذ وجودة التقييم وكيفية التحقق من التعلّم.') },
      { name: x('Based in the UK', 'مقرنا المملكة المتحدة'), text: x('A clearly identified private accreditation company registered in England and Wales.', 'شركة اعتماد خاصة واضحة الهوية ومسجلة في إنجلترا وويلز.') },
      { name: x('Use of the accreditation mark', 'استخدام علامة الاعتماد'), text: x('You may display the mark for the approved activity while its accreditation is current.', 'يمكنك عرض العلامة على النشاط المعتمد طوال مدة سريان اعتماده.') },
      { name: x('A record anyone can check', 'سجل متاح للتحقق'), text: x('Clients can look up your reference and see the scope, dates and status.', 'يمكن للعملاء البحث برقمك المرجعي ورؤية النطاق والتواريخ والحالة.') },
    ],
  },
  {
    title: x('Visibility', 'الظهور'), intro: x('Help to tell people about your accreditation accurately.', 'مساعدة في التعريف باعتمادك بدقة.'),
    items: [
      { name: x('Provider directory', 'دليل المزوّدين'), text: x('If you agree, your organisation and its accredited activities appear in our public directory.', 'بموافقتك، تظهر مؤسستك وأنشطتها المعتمدة في دليلنا العام.') },
      { name: x('A clear difference', 'تميّز واضح'), text: x('You can show clients that someone outside your organisation has reviewed the activity.', 'يمكنك أن تبيّن لعملائك أن جهة خارجية راجعت النشاط.') },
      { name: x('Wording you can rely on', 'صياغة يمكنك الاعتماد عليها'), text: x('Guidance on what you may say, so your marketing matches your approved scope.', 'إرشادات لما يمكنك قوله، حتى يتوافق تسويقك مع النطاق المعتمد.') },
    ],
  },
  {
    title: x('Educational quality', 'جودة التعليم'), intro: x('The review is useful even before the decision.', 'المراجعة مفيدة حتى قبل صدور القرار.'),
    items: [
      { name: x('Clear evidence lists', 'قوائم أدلة واضحة'), text: x('Each category says what to prepare before you apply.', 'توضح كل فئة ما عليك تجهيزه قبل التقديم.') },
      { name: x('Feedback on your design', 'ملاحظات على تصميمك'), text: x('Assessors point out where outcomes, teaching or assessment could be stronger.', 'يوضح المقيّمون أين يمكن تعزيز المخرجات أو التدريس أو التقييم.') },
      { name: x('Continued checks', 'متابعة مستمرة'), text: x('Proportionate monitoring after approval helps keep standards in place.', 'تساعد المتابعة المتناسبة بعد الموافقة على الحفاظ على المستوى.') },
    ],
  },
  {
    title: x('Convenience', 'سهولة التعامل'), intro: x('One framework, even if you teach in several ways.', 'إطار واحد حتى لو تعددت أساليب التدريس لديك.'),
    items: [
      { name: x('Nine formats', 'تسع صيغ'), text: x('In person, live online, recorded, events, programmes, platforms and short sessions.', 'حضوري ومباشر ومسجل وفعاليات وبرامج ومنصات وجلسات قصيرة.') },
      { name: x('Mixed packages', 'باقات متنوعة'), text: x('Combine activities from different categories in one package.', 'اجمع أنشطة من فئات مختلفة في باقة واحدة.') },
      { name: x('English and Arabic', 'العربية والإنجليزية'), text: x('Read our guidance and write to us in either language.', 'اقرأ إرشاداتنا وراسلنا بأي من اللغتين.') },
    ],
  },
];
