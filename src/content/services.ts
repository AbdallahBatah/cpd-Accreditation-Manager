import type { T } from '@/lib/i18n';

export type Service = {
  slug: string;
  group: 'courses' | 'events' | 'programmes' | 'platform';
  name: T;
  summary: T;
  covers: T;
  excludes: T;
  criteria: T[];
  evidence: T[];
};

export const groups: Record<Service['group'], T> = {
  courses: { en: 'Courses and short sessions', ar: 'الدورات والجلسات القصيرة' },
  events: { en: 'Conferences and events', ar: 'المؤتمرات والفعاليات' },
  programmes: { en: 'Professional programmes', ar: 'البرامج المهنية' },
  platform: { en: 'Learning platforms', ar: 'منصات التعلّم' },
};

const x = (en: string, ar: string): T => ({ en, ar });

export const services: Service[] = [
  {
    slug: 'face-to-face-courses', group: 'courses',
    name: x('Face-to-face courses', 'الدورات الحضورية'),
    summary: x('Classroom courses and practical training, over one day or several, taught in person.', 'دورات صفية وتدريب عملي ليوم واحد أو عدة أيام، تُقدَّم حضورياً.'),
    covers: x('The named course, its version, how it is delivered, the provider and the approved learning hours.', 'الدورة المسماة وإصدارها وطريقة تقديمها والجهة المقدِّمة وساعات التعلّم المعتمدة.'),
    excludes: x('Your other courses, your trainers as individuals, or the safety of the venue.', 'دوراتك الأخرى، أو مدربوك بصفتهم الشخصية، أو سلامة مكان الانعقاد.'),
    criteria: [
      x('Learning outcomes that match the content and the assessment', 'مخرجات تعلّم متوافقة مع المحتوى والتقييم'),
      x('Accurate, current and referenced curriculum', 'منهج دقيق وحديث وموثّق المراجع'),
      x('Trainers suited to the subject', 'مدربون مناسبون للموضوع'),
      x('Attendance that can be checked', 'حضور يمكن التحقق منه'),
      x('Access and safety arrangements at the venue', 'ترتيبات الوصول والسلامة في مكان الانعقاد'),
    ],
    evidence: [
      x('Course title, version, aims and learning outcomes', 'عنوان الدورة وإصدارها وأهدافها ومخرجات التعلّم'),
      x('Audience, entry requirements, dates and location', 'الفئة المستهدفة وشروط الالتحاق والتواريخ والمكان'),
      x('Agenda with timings in minutes', 'جدول الجلسات بالتوقيت بالدقائق'),
      x('Trainer profiles or CVs', 'السير الذاتية للمدربين'),
      x('Sample learning materials', 'عينات من المواد التعليمية'),
      x('Assessment tools and pass rules, where used', 'أدوات التقييم وقواعد النجاح إن وُجدت'),
      x('Attendance method and feedback form', 'آلية تسجيل الحضور ونموذج التغذية الراجعة'),
      x('Venue and accessibility arrangements', 'ترتيبات المكان وإتاحة الوصول'),
      x('Examples of your marketing for the course', 'نماذج من المواد التسويقية للدورة'),
    ],
  },
  {
    slug: 'live-online-courses', group: 'courses',
    name: x('Live online courses', 'الدورات المباشرة عبر الإنترنت'),
    summary: x('Scheduled virtual classrooms where a trainer and learners are present at the same time.', 'فصول افتراضية مجدولة يحضرها المدرب والمتعلمون في الوقت نفسه.'),
    covers: x('Live, instructor-led online teaching, including the live online part of a hybrid course.', 'التعليم المباشر بقيادة مدرب عبر الإنترنت، بما في ذلك الجزء المباشر من الدورات المدمجة.'),
    excludes: x('Broadcasting a pre-recorded video. That is assessed as a recorded course.', 'بثّ فيديو مسجّل مسبقاً؛ فهذا يُقيَّم ضمن فئة الدورات المسجلة.'),
    criteria: [
      x('Real interaction with the trainer during the session', 'تفاعل حقيقي مع المدرب أثناء الجلسة'),
      x('Reliable joining and attendance records', 'سجلات دخول وحضور موثوقة'),
      x('A stable platform and a backup plan', 'منصة مستقرة وخطة بديلة'),
      x('Assessment that shows what was learned', 'تقييم يبيّن ما تم تعلّمه'),
      x('Access support for participants', 'دعم إتاحة الوصول للمشاركين'),
    ],
    evidence: [
      x('Course outline, audience, language and timetable', 'مخطط الدورة والفئة المستهدفة واللغة والجدول الزمني'),
      x('Learning outcomes and course materials', 'مخرجات التعلّم ومواد الدورة'),
      x('Trainer CV, including online teaching experience', 'السيرة الذاتية للمدرب، متضمنة خبرته في التدريس عبر الإنترنت'),
      x('The delivery platform and how learners join', 'منصة التقديم وطريقة انضمام المتعلمين'),
      x('How attendance and participation are logged', 'كيفية تسجيل الحضور والمشاركة'),
      x('Assessment plan', 'خطة التقييم'),
      x('What happens if the connection fails', 'الإجراء المتبع عند انقطاع الاتصال'),
    ],
  },
  {
    slug: 'recorded-courses', group: 'courses',
    name: x('Recorded and self-paced courses', 'الدورات المسجلة والذاتية'),
    summary: x('Video, audio and modular e-learning that people complete in their own time.', 'فيديو وصوت ووحدات تعلّم إلكتروني يكملها المتعلم في الوقت الذي يناسبه.'),
    covers: x('The reviewed version of the course, its completion rules and its substantiated learning time.', 'النسخة التي تمت مراجعتها من الدورة وقواعد إكمالها ووقت التعلّم المثبت.'),
    excludes: x('The platform that hosts it, which is a separate category.', 'المنصة المستضيفة، فهي فئة مستقلة.'),
    criteria: [
      x('Module outcomes in a sensible order', 'مخرجات لكل وحدة بتسلسل منطقي'),
      x('Rights to the content and clear sources', 'حقوق استخدام المحتوى ووضوح المصادر'),
      x('Meaningful checks, not passive watching', 'اختبارات فهم حقيقية، لا مشاهدة سلبية'),
      x('Completion tracking that works', 'تتبّع إكمال يعمل فعلياً'),
      x('A defensible method for counting hours', 'طريقة سليمة لاحتساب الساعات'),
    ],
    evidence: [
      x('Module-by-module syllabus with outcomes', 'منهج مفصّل لكل وحدة مع مخرجاتها'),
      x('Audience and entry requirements', 'الفئة المستهدفة وشروط الالتحاق'),
      x('Reviewer access to the full course, or protected samples', 'حساب مراجع للدورة كاملة أو عينات محمية'),
      x('Content sources, permissions and version date', 'مصادر المحتوى والأذونات وتاريخ الإصدار'),
      x('Author or trainer credentials', 'مؤهلات المؤلف أو المدرب'),
      x('How you worked out the learning time', 'طريقة احتساب وقت التعلّم'),
      x('Assessments, pass and retake rules', 'التقييمات وقواعد النجاح والإعادة'),
      x('Completion rules and learner support', 'قواعد الإكمال ودعم المتعلمين'),
      x('Captions, transcripts or other accessible alternatives', 'الترجمة النصية أو النصوص المكتوبة أو بدائل أخرى لإتاحة الوصول'),
    ],
  },
  {
    slug: 'workshops-and-webinars', group: 'courses',
    name: x('Short workshops and webinars', 'ورش العمل القصيرة والندوات عبر الإنترنت'),
    summary: x('Focused sessions, from about half an hour to half a day, in a room or online.', 'جلسات مركّزة تتراوح من نحو نصف ساعة إلى نصف يوم، حضورياً أو عبر الإنترنت.'),
    covers: x('A single short session with its own outcomes, presenter and attendance record.', 'جلسة قصيرة واحدة لها مخرجاتها ومقدّمها وسجل حضورها.'),
    excludes: x('Promotional events, and on-demand recordings of the session.', 'الفعاليات الترويجية، والتسجيلات المتاحة عند الطلب للجلسة.'),
    criteria: [
      x('One to four realistic learning outcomes', 'من مخرج واحد إلى أربعة مخرجات تعلّم واقعية'),
      x('A competent and independent presenter', 'مقدّم كفء ومستقل'),
      x('A clear, well-used agenda', 'جدول واضح ومستثمر جيداً'),
      x('Practice, questions or reflection', 'تطبيق أو أسئلة أو تأمل'),
      x('Proof that people attended', 'إثبات حضور المشاركين'),
    ],
    evidence: [
      x('Session outline and timetable', 'مخطط الجلسة وجدولها الزمني'),
      x('Date, time zone, language, and the venue or platform', 'التاريخ والمنطقة الزمنية واللغة ومكان الانعقاد أو المنصة'),
      x('Learning outcomes and intended audience', 'مخرجات التعلّم والفئة المستهدفة'),
      x('Presenter CV', 'السيرة الذاتية للمقدّم'),
      x('Sample slides, handouts or script', 'عينة من الشرائح أو المطبوعات أو النص'),
      x('How attendance is confirmed', 'طريقة تأكيد الحضور'),
      x('How learning is evaluated', 'طريقة تقييم التعلّم'),
      x('Sponsor disclosures, if any', 'الإفصاح عن الرعاة إن وُجدوا'),
      x('Accessibility arrangements and a backup plan for technical problems', 'ترتيبات إتاحة الوصول وخطة بديلة للأعطال التقنية'),
    ],
  },
  {
    slug: 'conferences-with-courses', group: 'events',
    name: x('Conferences with courses or workshops', 'المؤتمرات التي تتضمن دورات أو ورشاً'),
    summary: x('Multi-session events that combine talks with structured courses or workshops.', 'فعاليات متعددة الجلسات تجمع بين المحاضرات والدورات أو الورش المنظمة.'),
    covers: x('The named edition of the event and the specific learning components that were approved.', 'النسخة المسماة من الفعالية ومكوّنات التعلّم المحددة التي تم اعتمادها.'),
    excludes: x('Future editions, exhibitions, meals, networking and sponsor promotions.', 'النسخ المستقبلية والمعارض والوجبات والتعارف وعروض الرعاة الترويجية.'),
    criteria: [
      x('Each session mapped and timed separately', 'كل جلسة محددة وموقّتة على حدة'),
      x('Outcomes for every course or workshop', 'مخرجات لكل دورة أو ورشة'),
      x('Qualified speakers with interests declared', 'متحدثون مؤهلون مع الإفصاح عن المصالح'),
      x('Attendance recorded by session', 'تسجيل الحضور لكل جلسة'),
      x('No double counting of parallel sessions', 'عدم احتساب الجلسات المتزامنة مرتين'),
    ],
    evidence: [
      x('Event title, dates and location or platform', 'عنوان الفعالية وتواريخها ومكانها أو منصتها'),
      x('Agenda with exact start, end and break times', 'جدول بأوقات البدء والانتهاء والاستراحات بدقة'),
      x('Outline and outcomes for each course or workshop', 'مخطط ومخرجات كل دورة أو ورشة'),
      x('Speaker and presenter credentials', 'مؤهلات المتحدثين والمقدّمين'),
      x('Sponsorship and conflict disclosures', 'الإفصاح عن الرعاية وتضارب المصالح'),
      x('Attendance controls for each session', 'ضوابط الحضور لكل جلسة'),
      x('Sample participant certificate', 'نموذج شهادة المشارك'),
    ],
  },
  {
    slug: 'conferences-and-talks', group: 'events',
    name: x('Conferences and public talks', 'المؤتمرات والمحاضرات العامة'),
    summary: x('Keynotes, scientific sessions and moderated panels, without separate courses.', 'كلمات رئيسية وجلسات علمية وحلقات نقاش مُدارة، من دون دورات منفصلة.'),
    covers: x('The defined event and its eligible educational sessions, in person, online or hybrid.', 'الفعالية المحددة وجلساتها التعليمية المؤهلة، حضورياً أو عبر الإنترنت أو بشكل مدمج.'),
    excludes: x('Ceremonies, entertainment, sales pitches, exhibitions and social time.', 'المراسم والترفيه والعروض البيعية والمعارض والأوقات الاجتماعية.'),
    criteria: [
      x('A learning purpose for every claimed session', 'غرض تعليمي لكل جلسة مُدرجة'),
      x('Credible, balanced content', 'محتوى موثوق ومتوازن'),
      x('Suitable speakers with interests declared', 'متحدثون مناسبون مع الإفصاح عن المصالح'),
      x('Verified presence, not just registration', 'حضور متحقق منه وليس مجرد تسجيل'),
      x('Time mapped session by session', 'توزيع الوقت جلسة بجلسة'),
    ],
    evidence: [
      x('Programme and session timetable', 'البرنامج والجدول الزمني للجلسات'),
      x('Learning purpose of each session', 'الغرض التعليمي لكل جلسة'),
      x('Speaker expertise and declared interests', 'خبرة المتحدثين والمصالح المفصح عنها'),
      x('Sponsor involvement', 'دور الرعاة'),
      x('Attendance method', 'آلية تسجيل الحضور'),
      x('Feedback or reflection method', 'آلية التغذية الراجعة أو التأمل'),
      x('Final programme and actual timings, after the event', 'البرنامج النهائي والتوقيتات الفعلية بعد الفعالية'),
    ],
  },
  {
    slug: 'face-to-face-diplomas', group: 'programmes',
    name: x('Face-to-face professional diplomas and certifications', 'الدبلومات والشهادات المهنية الحضورية'),
    summary: x('Longer professional programmes taught in person, with modules and formal assessment.', 'برامج مهنية أطول تُدرَّس حضورياً، مكوّنة من وحدات وتقييم رسمي.'),
    covers: x('The documented training programme, reviewed as private CPD learning.', 'البرنامج التدريبي الموثّق، بعد مراجعته بوصفه تطويراً مهنياً مستمراً خاصاً.'),
    excludes: x('Academic degrees, regulated qualification levels, credit transfer or a licence to practise.', 'الدرجات الأكاديمية ومستويات المؤهلات المنظَّمة ونقل الساعات وتراخيص المزاولة.'),
    criteria: [
      x('Programme and module outcomes that build on each other', 'مخرجات للبرنامج والوحدات تبني على بعضها'),
      x('Fair admission rules and clear learner information', 'قواعد قبول عادلة ومعلومات واضحة للمتعلم'),
      x('Competent trainers, assessors and examiners', 'مدربون ومقيّمون وواضعو اختبارات أكفاء'),
      x('An assessment plan that tests practical ability', 'خطة تقييم تختبر القدرة العملية'),
      x('Secure exams, moderation and appeals', 'اختبارات آمنة ومراجعة للدرجات ونظام تظلّم'),
    ],
    evidence: [
      x('Programme prospectus and named programme director', 'دليل البرنامج واسم مديره'),
      x('Who issues the certificate, and whether the award is regulated', 'الجهة التي تصدر الشهادة، وهل المؤهل منظَّم رسمياً أم لا'),
      x('Delivery locations and languages', 'أماكن التقديم ولغاته'),
      x('Detailed syllabus, module map and contact hours', 'منهج مفصّل وخريطة الوحدات وساعات التدريس'),
      x('Admission rules and learner contract', 'قواعد القبول وعقد المتعلم'),
      x('Learner fees and refund rules', 'رسوم المتعلمين وقواعد الاسترداد'),
      x('Trainer and assessor CVs', 'السير الذاتية للمدربين والمقيّمين'),
      x('Assessment plan, marking guide and resit rules', 'خطة التقييم ودليل التصحيح وقواعد الإعادة'),
      x('How identity, attendance and missed sessions are recorded', 'طريقة توثيق الهوية والحضور والجلسات الفائتة'),
      x('Venue capacity, accessibility and safety', 'سعة المكان وإتاحة الوصول والسلامة'),
      x('Complaints and appeals arrangements', 'إجراءات الشكاوى والتظلّم'),
      x('Sample certificate and marketing copy', 'نموذج الشهادة والمواد التسويقية'),
      x('Proof that you may use the materials', 'إثبات حق استخدام المواد'),
    ],
  },
  {
    slug: 'online-diplomas', group: 'programmes',
    name: x('Online professional diplomas and certifications', 'الدبلومات والشهادات المهنية عبر الإنترنت'),
    summary: x('Professional programmes delivered live, self-paced or as a blend of both.', 'برامج مهنية تُقدَّم مباشرة أو ذاتياً أو بمزيج من الاثنين.'),
    covers: x('The identified programme, version and delivery modes.', 'البرنامج المحدد وإصداره وطرق تقديمه.'),
    excludes: x('Regulated qualification status, or the competence of an individual graduate.', 'صفة المؤهل المنظَّم، أو كفاءة خريج بعينه.'),
    criteria: [
      x('A coherent curriculum with current content', 'منهج مترابط بمحتوى حديث'),
      x('A learner journey that works from start to finish', 'رحلة تعلّم تعمل من البداية إلى النهاية'),
      x('Identity, attendance and completion controls', 'ضوابط الهوية والحضور والإكمال'),
      x('Protected assessments and checked marking', 'تقييمات محمية وتصحيح خاضع للمراجعة'),
      x('Direct evidence for any practical claim', 'دليل مباشر على أي ادعاء بمهارة عملية'),
    ],
    evidence: [
      x('Programme title, awarding body and award rules', 'عنوان البرنامج والجهة المانحة وقواعد المنح'),
      x('Curriculum map, hours and references', 'خريطة المنهج والساعات والمراجع'),
      x('Reviewer account for the learning platform', 'حساب مراجع على منصة التعلّم'),
      x('Trainer and assessor CVs', 'السير الذاتية للمدربين والمقيّمين'),
      x('Assessment plan, pass criteria and retake policy', 'خطة التقييم ومعايير النجاح وسياسة الإعادة'),
      x('How learner identity is checked', 'طريقة التحقق من هوية المتعلم'),
      x('Learner support and data protection arrangements', 'دعم المتعلمين وترتيبات حماية البيانات'),
      x('Promotional wording', 'الصياغة الترويجية'),
    ],
  },
  {
    slug: 'learning-platforms', group: 'platform',
    name: x('Learning management systems', 'أنظمة إدارة التعلّم'),
    summary: x('A review of the platform itself: how it teaches, tracks, assesses and protects learners.', 'مراجعة للمنصة نفسها: كيف تُعلّم وتتابع وتقيّم وتحمي المتعلمين.'),
    covers: x('The modules and version of the platform that were assessed.', 'وحدات المنصة وإصدارها اللذان خضعا للتقييم.'),
    excludes: x('The courses it hosts. Each course needs its own accreditation.', 'الدورات المستضافة عليها؛ فكل دورة تحتاج إلى اعتماد خاص بها.'),
    criteria: [
      x('Course setup, sequencing and version control', 'إعداد الدورات وتسلسلها وضبط إصداراتها'),
      x('Navigation and accessibility for learners', 'سهولة التنقل وإتاحة الوصول للمتعلمين'),
      x('Sound assessments and audit trails', 'تقييمات سليمة وسجلات تدقيق'),
      x('Trustworthy attendance and completion data', 'بيانات حضور وإكمال موثوقة'),
      x('Privacy, access control and recovery', 'الخصوصية وضبط الوصول واستعادة البيانات'),
    ],
    evidence: [
      x('Demonstration account or supervised demo', 'حساب تجريبي أو عرض توضيحي بإشرافكم'),
      x('System architecture and feature list', 'بنية النظام وقائمة الخصائص'),
      x('A sample course, using no real learner data', 'دورة نموذجية من دون بيانات متعلمين حقيقية'),
      x('Sample enrolment, attendance and completion exports', 'نماذج تصدير التسجيل والحضور والإكمال'),
      x('Assessment settings and a sample certificate', 'إعدادات التقييم ونموذج شهادة'),
      x('Accessibility and security documents', 'وثائق إتاحة الوصول والأمان'),
      x('Incident and change procedures', 'إجراءات الحوادث والتغييرات'),
    ],
  },
];

export const serviceBySlug = (slug: string) => services.find((s) => s.slug === slug);
