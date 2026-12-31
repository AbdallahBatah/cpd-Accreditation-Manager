import type { T } from '@/lib/i18n';
const x = (en: string, ar: string): T => ({ en, ar });

export const stages: { title: T; who: T; short: T; detail: T[] }[] = [
  {
    title: x('Scope and quotation', 'تحديد النطاق وعرض السعر'), who: x('You and our intake team', 'أنت وفريق الاستقبال'),
    short: x('We agree which activities you want accredited and which category each belongs to, then send a written quotation.', 'نتفق على الأنشطة التي تريد اعتمادها وفئة كل منها، ثم نرسل عرض سعر مكتوباً.'),
    detail: [x('You tell us the number of activities, their format, country and language.', 'تخبرنا بعدد الأنشطة وصيغتها والبلد واللغة.'), x('We explain the evidence each category needs and anything that cannot be accredited.', 'نوضح الأدلة التي تحتاجها كل فئة وما لا يمكن اعتماده.'), x('The quotation states what is included and the terms that apply.', 'يبيّن العرض ما يشمله والشروط المنطبقة.')],
  },
  {
    title: x('Application and evidence', 'الطلب والأدلة'), who: x('Administrator', 'الإداري'),
    short: x('You submit your documents. An administrator checks that the file is complete, without judging its merits.', 'تقدّم مستنداتك، ويتأكد الإداري من اكتمال الملف من دون الحكم على جودته.'),
    detail: [x('You identify the provider, the activity owner and any claims to regulated status.', 'تحدد الجهة المقدِّمة ومالك النشاط وأي ادعاء بصفة تنظيمية.'), x('If something is missing, we ask for it before assessment begins.', 'إذا نقص شيء نطلبه قبل بدء التقييم.'), x('An application in progress is not an accreditation and may not be advertised as one.', 'الطلب قيد المعالجة ليس اعتماداً ولا يجوز الإعلان عنه بهذه الصفة.')],
  },
  {
    title: x('Expert assessment', 'التقييم المتخصص'), who: x('Assessor with no conflict of interest', 'مقيّم بلا تضارب مصالح'),
    short: x('An assessor reads the evidence against the published criteria for your category and records the findings.', 'يراجع المقيّم الأدلة وفق معايير فئتك ويدوّن النتائج.'),
    detail: [x('People review your evidence. We do not use artificial intelligence to read, score or judge it.', 'يراجع أدلتك أشخاص. ولا نستخدم الذكاء الاصطناعي لقراءتها أو تقييمها أو الحكم عليها.'), x('Learning hours are worked out from your real timetable, leaving out breaks and promotion.', 'تُحتسب ساعات التعلّم من جدولك الفعلي بعد استبعاد الاستراحات والترويج.'), x('Where something can be put right, you are told what to correct before reassessment.', 'إذا كان بالإمكان تصحيح أمر ما، نخبرك بما يلزم قبل إعادة التقييم.')],
  },
  {
    title: x('Independent decision', 'القرار المستقل'), who: x('Decision-maker who did not assess', 'صاحب قرار لم يشارك في التقييم'),
    short: x('A different, authorised person approves, asks for more or refuses, and records the reasons.', 'يوافق شخص آخر مخوّل أو يطلب المزيد أو يرفض، ويدوّن الأسباب.'),
    detail: [x('An approval names the activity, delivery mode, hours, dates and any limits.', 'تحدد الموافقة النشاط وطريقة التقديم والساعات والتواريخ وأي قيود.'), x('Once released, the record can be checked by anyone.', 'بعد إصداره، يمكن لأي شخص التحقق من السجل.'), x('If you believe the process went wrong, you can appeal to someone who played no part in the decision.', 'إذا رأيت أن خطأ وقع في الإجراءات، يمكنك التظلّم أمام شخص لم يشارك في القرار.')],
  },
];
