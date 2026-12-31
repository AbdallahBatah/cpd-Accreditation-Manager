import type { T } from '@/lib/i18n';

/**
 * The questions and evidence for each category, taken from the company's own forms:
 * F025, F027, F031 and F033, parts 01 (application) and 02 (evidence), with F031 parts 03 to 05 for the diploma evidence.
 * Details already held on the account (legal name, contact) are not asked again.
 * When the company changes a form, add a new edition here and keep the old one: applications stay on the edition they started with.
 * The other five categories have no question list yet, so they cannot be applied for online.
 */
export type Question = { key: string; label: T; hint?: T; kind: 'text' | 'area' | 'date' | 'hours' | 'choice'; optional?: boolean; options?: { value: string; label: T }[] };
export type Evidence = { key: string; label: T };
export type ApplicationForm = { version: string; source: string; questions: Question[]; evidence: Evidence[] };

const x = (en: string, ar: string): T => ({ en, ar });
const none = x('Write "None" if there are none.', 'اكتب «لا يوجد» إن لم تكن هناك شروط.');
const audience: Question = { key: 'audience', kind: 'area', label: x('Who is it for?', 'لمن هذا النشاط؟') };
const entry: Question = { key: 'prerequisites', kind: 'area', label: x('Entry requirements', 'شروط الالتحاق'), hint: none };
const outcomes: Question = { key: 'outcomes', kind: 'area', label: x('Learning outcomes', 'مخرجات التعلّم'), hint: x('One on each line: what people will be able to do afterwards.', 'مخرج في كل سطر: ما الذي سيتمكن المشارك من فعله بعد النشاط.') };
const version: Question = { key: 'version', kind: 'text', label: x('Version or edition', 'الإصدار أو الطبعة') };
const hours: Question = { key: 'hours', kind: 'hours', label: x('Learning hours you propose', 'ساعات التعلّم التي تقترحها'), hint: x('Leave out breaks and registration. The assessment confirms the final figure.', 'من دون الاستراحات والتسجيل. يؤكد التقييم الرقم النهائي.') };

export const applicationForms: Record<string, ApplicationForm[]> = {
  'face-to-face-courses': [{
    version: 'F025-1', source: 'ICPD-F025-01, 02',
    questions: [
      version,
      { key: 'reference', kind: 'text', optional: true, label: x('Your own reference for the course', 'الرقم المرجعي للدورة لديكم') },
      audience, entry, outcomes,
      { key: 'location', kind: 'text', label: x('Where is it taught?', 'أين تُقدَّم الدورة؟') },
      { key: 'duration', kind: 'text', label: x('How long is it?', 'ما مدتها؟'), hint: x('For example: 3 days, 6 hours a day.', 'مثال: 3 أيام، 6 ساعات يومياً.') },
      { key: 'dates', kind: 'text', label: x('Dates', 'التواريخ'), hint: x('Planned dates, or "On request".', 'التواريخ المخطط لها، أو «عند الطلب».') },
      hours,
      { key: 'trainer', kind: 'area', label: x('Lead trainer and their qualifications', 'المدرب الرئيسي ومؤهلاته') },
    ],
    evidence: [
      { key: 'syllabus', label: x('Objectives, learning outcomes and syllabus', 'الأهداف ومخرجات التعلّم والمنهج') },
      { key: 'agenda', label: x('Agenda with timings and learning hours', 'جدول الجلسات بالتوقيت وساعات التعلّم') },
      { key: 'trainer-cv', label: x('Trainer CV and proof of qualifications', 'السيرة الذاتية للمدرب وما يثبت مؤهلاته') },
      { key: 'materials', label: x('Course materials and their sources', 'مواد الدورة ومصادرها') },
      { key: 'assessment', label: x('Activities and assessment tools', 'الأنشطة وأدوات التقييم') },
      { key: 'attendance', label: x('Attendance record and feedback form', 'سجل الحضور ونموذج التغذية الراجعة') },
      { key: 'venue', label: x('Venue, accessibility and marketing', 'المكان وإتاحة الوصول والمواد التسويقية') },
    ],
  }],
  'recorded-courses': [{
    version: 'F027-1', source: 'ICPD-F027-01, 02',
    questions: [
      version,
      { key: 'subject', kind: 'text', label: x('Subject', 'الموضوع') },
      audience, entry,
      { key: 'platform', kind: 'text', label: x('Which platform is it on?', 'على أي منصة تُقدَّم؟') },
      { key: 'access', kind: 'area', label: x('How can a reviewer see the whole course?', 'كيف يمكن للمراجع الاطلاع على الدورة كاملة؟'), hint: x('Explain the steps. Do not write a password here: we will ask for it safely when it is needed.', 'اشرح الخطوات. لا تكتب كلمة مرور هنا، وسنطلبها بطريقة آمنة عند الحاجة.') },
      hours,
      { key: 'hours-method', kind: 'area', label: x('How did you work out the hours?', 'كيف احتسبت الساعات؟') },
    ],
    evidence: [
      { key: 'mapping', label: x('Which outcome each module teaches', 'المخرج الذي تغطيه كل وحدة') },
      { key: 'syllabus', label: x('Syllabus and content sources', 'المنهج ومصادر المحتوى') },
      { key: 'author', label: x('Author credentials and rights to the content', 'مؤهلات المؤلف وحقوق المحتوى') },
      { key: 'accessibility', label: x('Accessibility and learner support', 'إتاحة الوصول ودعم المتعلمين') },
      { key: 'assessment', label: x('Assessments and completion rules', 'التقييمات وقواعد الإكمال') },
    ],
  }],
  'face-to-face-diplomas': [{
    version: 'F031-1', source: 'ICPD-F031-01 to 05',
    questions: [
      { key: 'award', kind: 'text', label: x('Exact wording on the certificate', 'النص الذي سيظهر على الشهادة') },
      { key: 'issuer', kind: 'text', label: x('Who issues the certificate?', 'من يصدر الشهادة؟') },
      { key: 'regulated', kind: 'area', label: x('Is the award regulated by any authority?', 'هل المؤهل منظَّم من أي جهة رسمية؟'), hint: x('Name the authority, or write "Not regulated".', 'اذكر اسم الجهة، أو اكتب «غير منظَّم».') },
      { key: 'locations', kind: 'text', label: x('Where is it taught?', 'أين يُقدَّم البرنامج؟') },
      { key: 'languages', kind: 'text', label: x('Teaching languages', 'لغات التدريس') },
      { key: 'director', kind: 'text', label: x('Programme director and contact', 'مدير البرنامج وبيانات التواصل معه') },
      audience, entry, outcomes,
      { key: 'duration', kind: 'text', label: x('How long is it?', 'ما مدته؟') },
      { key: 'modules', kind: 'area', label: x('Modules', 'الوحدات'), hint: x('One on each line, with its contact hours.', 'وحدة في كل سطر مع ساعات تدريسها.') },
      hours,
    ],
    evidence: [
      { key: 'curriculum', label: x('Curriculum, module map and contact hours', 'المنهج وخريطة الوحدات وساعات التدريس') },
      { key: 'admission', label: x('Admission rules and learner information', 'قواعد القبول والمعلومات المقدَّمة للمتعلم') },
      { key: 'fees', label: x('Fees and refund rules', 'الرسوم وقواعد الاسترداد') },
      { key: 'trainers', label: x('Trainer and assessor CVs', 'السير الذاتية للمدربين والمقيّمين') },
      { key: 'venue', label: x('Venue capacity, accessibility and safety', 'سعة المكان وإتاحة الوصول والسلامة') },
      { key: 'assessment', label: x('Assessment plan, weighting and pass marks', 'خطة التقييم والأوزان ودرجات النجاح') },
      { key: 'integrity', label: x('Exam security, marking checks and resits', 'أمن الاختبارات ومراجعة التصحيح وقواعد الإعادة') },
      { key: 'appeals', label: x('Complaints and assessment appeals', 'الشكاوى والتظلّم من التقييم') },
      { key: 'attendance', label: x('How identity, attendance and missed sessions are recorded', 'طريقة توثيق الهوية والحضور والجلسات الفائتة') },
    ],
  }],
  'workshops-and-webinars': [{
    version: 'F033-1', source: 'ICPD-F033-01, 02',
    questions: [
      { key: 'language', kind: 'text', label: x('Language', 'اللغة') },
      { key: 'delivery', kind: 'choice', label: x('How is it delivered?', 'كيف يُقدَّم؟'), options: [{ value: 'in-person', label: x('In person', 'حضورياً') }, { value: 'online', label: x('Online', 'عبر الإنترنت') }, { value: 'both', label: x('Both at once', 'بالطريقتين معاً') }] },
      { key: 'place', kind: 'text', label: x('Address or online platform', 'العنوان أو المنصة الإلكترونية') },
      { key: 'date', kind: 'date', label: x('Date', 'التاريخ') },
      { key: 'times', kind: 'text', label: x('Start time, end time and time zone', 'وقت البداية والنهاية والمنطقة الزمنية') },
      audience, entry,
      { ...outcomes, hint: x('One to four, each on its own line.', 'من مخرج واحد إلى أربعة، كل مخرج في سطر.') },
      hours,
      { key: 'speakers', kind: 'area', label: x('Speakers and their experience', 'المتحدثون وخبراتهم') },
    ],
    evidence: [
      { key: 'agenda', label: x('Agenda showing what each part teaches', 'جدول يوضح ما يغطيه كل جزء') },
      { key: 'materials', label: x('Sample slides, references and materials', 'عينات من الشرائح والمراجع والمواد') },
      { key: 'presenter', label: x('Presenter CV and sponsor disclosures', 'السيرة الذاتية للمقدّم والإفصاح عن الرعاة') },
      { key: 'interaction', label: x('How people take part and how learning is checked', 'طريقة مشاركة الحضور والتحقق من التعلّم') },
      { key: 'accessibility', label: x('Accessibility and a backup plan for technical problems', 'إتاحة الوصول وخطة بديلة للأعطال التقنية') },
    ],
  }],
};

export const openCategories = Object.keys(applicationForms);
export const latestForm = (category: string) => (Object.hasOwn(applicationForms, category) ? applicationForms[category].at(-1) : undefined);
export function formFor(category: string, versionId: string) {
  const f = applicationForms[category]?.find((v) => v.version === versionId);
  if (!f) throw new Error(`No form ${versionId} for ${category}`);
  return f;
}

/** The words the client agrees to when sending. Change the version whenever the wording changes. */
export const declaration = {
  version: '2026-12-31 working text',
  text: x('The information and files are true and complete to the best of my knowledge, and I am authorised to send this application for the account holder. I understand that sending it, or paying for it, does not mean the activities are accredited.', 'المعلومات والملفات صحيحة وكاملة على حد علمي، وأنا مفوّض بإرسال هذا الطلب نيابة عن صاحب الحساب. وأفهم أن إرسال الطلب أو سداد رسومه لا يعني حصول الأنشطة على الاعتماد.'),
};
