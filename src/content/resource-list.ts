import type { T } from '@/lib/i18n';

export const sectionKeys = ['applications', 'policies', 'course_info', 'assessments', 'consent', 'communications', 'general'] as const;
export const useKeys = ['read', 'fill', 'upload'] as const;
export const audienceKeys = ['staff', 'chosen', 'accredited', 'all'] as const;
export type Section = (typeof sectionKeys)[number]; export type Use = (typeof useKeys)[number]; export type Audience = (typeof audienceKeys)[number];
const x = (en: string, ar: string): T => ({ en, ar });
export const sectionText: Record<Section, T> = {
  applications: x('Applications and requests', 'الطلبات'), policies: x('Policies and agreements', 'السياسات والاتفاقيات'), course_info: x('Course information', 'معلومات الدورة'),
  assessments: x('Assessments and tests', 'التقييمات والاختبارات'), consent: x('Trainers and consent', 'المدربون والموافقات'), communications: x('Communications and forms', 'التواصل والنماذج'), general: x('Other resources', 'موارد أخرى'),
};
export const useText: Record<Use, T> = { read: x('To read', 'للقراءة'), fill: x('To fill in and return', 'للتعبئة والإعادة'), upload: x('Provider uploads its own', 'يرفعه المزوّد من عنده') };
export const audienceText: Record<Audience, T> = { staff: x('Staff only', 'الموظفون فقط'), chosen: x('Only companies you send it to', 'الشركات التي ترسله إليها فقط'), accredited: x('All accredited providers', 'كل المزوّدين المعتمدين'), all: x('Every provider with an account', 'كل مزوّد لديه حساب') };

type Entry = [code: string | null, section: Section, use: Use, required: boolean, en: string, ar: string, about?: T];
/** The suggested list: names only. The documents themselves are uploaded by staff and never kept in the code. */
export const suggested: Entry[] = [
  ['F008-01', 'applications', 'fill', false, 'Provider registration and declaration', 'تسجيل المزوّد وإقراره'],
  ['F025-01', 'applications', 'fill', false, 'Application: face-to-face course', 'طلب اعتماد دورة حضورية'], ['F026-01', 'applications', 'fill', false, 'Application: live online course', 'طلب اعتماد دورة مباشرة عن بعد'],
  ['F027-01', 'applications', 'fill', false, 'Application: recorded course', 'طلب اعتماد دورة مسجلة'], ['F028-01', 'applications', 'fill', false, 'Application: learning platform (LMS)', 'طلب اعتماد منصة تعليمية'],
  ['F029-01', 'applications', 'fill', false, 'Application: conference with courses or workshops', 'طلب اعتماد مؤتمر يضم دورات أو ورشاً'], ['F030-01', 'applications', 'fill', false, 'Application: conference or professional event', 'طلب اعتماد مؤتمر أو فعالية مهنية'],
  ['F031-01', 'applications', 'fill', false, 'Application: face-to-face diploma or certification', 'طلب اعتماد دبلوم أو شهادة مهنية حضورية'], ['F032-01', 'applications', 'fill', false, 'Application: online diploma or certification', 'طلب اعتماد دبلوم أو شهادة مهنية عن بعد'],
  ['F033-01', 'applications', 'fill', false, 'Application: workshop or webinar', 'طلب اعتماد ورشة أو ندوة'], ['F034-01', 'applications', 'fill', false, 'Trainer applicant and route selection', 'طلب المدرب واختيار المسار'],
  ['F011-01', 'applications', 'fill', false, 'Renewal application and declaration', 'طلب التجديد والإقرار'], ['F011-04', 'applications', 'fill', false, 'Notice of a material change', 'إشعار بتغيير جوهري'],
  ['F010-05', 'applications', 'fill', false, 'Request to correct or reissue a certificate', 'طلب تعديل شهادة أو إعادة إصدارها'], ['F019-02', 'applications', 'fill', false, 'Approval of a marketing claim or artwork', 'طلب الموافقة على إعلان أو تصميم'],
  ['F021-04', 'applications', 'fill', false, 'Cancellation or refund request', 'طلب إلغاء أو استرداد'], ['F013-01', 'applications', 'fill', false, 'Complaint form', 'نموذج شكوى'], ['F014-01', 'applications', 'fill', false, 'Appeal form', 'نموذج اعتراض'],
  ['F018-01', 'policies', 'fill', true, 'Accreditation agreement and signatures', 'اتفاقية الاعتماد والتواقيع'], ['F018-02', 'policies', 'read', false, 'Commercial schedule, fees and cancellation terms', 'الجدول التجاري والرسوم وشروط الإلغاء'],
  ['F003-01', 'policies', 'fill', true, 'Code of ethics acknowledgement', 'إقرار ميثاق الأخلاقيات'], ['F005-01', 'policies', 'fill', true, 'Confidentiality undertaking', 'تعهد السرية وحماية المعلومات'],
  ['003', 'policies', 'read', true, 'Code of ethics and professional conduct', 'ميثاق الأخلاقيات والسلوك المهني'], ['007', 'policies', 'read', false, 'CPD accreditation standards and criteria', 'معايير اعتماد CPD'],
  ['008', 'policies', 'read', false, 'Provider eligibility and application policy', 'سياسة أهلية المزوّدين وتقديم الطلبات'], ['011', 'policies', 'read', false, 'Renewal, surveillance and monitoring policy', 'سياسة التجديد والمتابعة'],
  ['012', 'policies', 'read', false, 'Suspension, withdrawal and revocation policy', 'سياسة التعليق والسحب والإلغاء'], ['013', 'policies', 'read', false, 'Complaints policy', 'سياسة الشكاوى'], ['014', 'policies', 'read', false, 'Appeals policy', 'سياسة الاعتراضات'],
  ['017', 'policies', 'read', true, 'CPD hours and evidence policy', 'سياسة احتساب ساعات CPD والأدلة'], ['019', 'policies', 'read', true, 'Logo, trademark and brand usage policy', 'سياسة استخدام الشعار والعلامة'],
  ['021', 'policies', 'read', true, 'Fees, payments, refunds and cancellations policy', 'سياسة الرسوم والدفع والاسترداد والإلغاء'], ['022', 'policies', 'read', false, 'Certificate verification and public register policy', 'سياسة التحقق من الشهادات والسجل العام'],
  [null, 'policies', 'upload', true, 'Your non-discrimination policy', 'سياسة عدم التمييز لديكم'], [null, 'policies', 'upload', true, 'Your health and safety policy', 'سياسة الصحة والسلامة لديكم'],
  [null, 'course_info', 'upload', true, 'Course objectives and outcomes', 'أهداف الدورة ومخرجاتها'], [null, 'course_info', 'upload', false, 'Handouts or workbook', 'مواد المتدرب أو كتاب العمل'],
  ['F025-02', 'course_info', 'fill', false, 'Course design and evidence checklist', 'قائمة تصميم الدورة وأدلتها'], ['F026-02', 'course_info', 'fill', false, 'Live online course evidence checklist', 'قائمة أدلة الدورة المباشرة عن بعد'], ['F027-02', 'course_info', 'fill', false, 'Recorded course evidence checklist', 'قائمة أدلة الدورة المسجلة'],
  ['F033-02', 'course_info', 'fill', false, 'Workshop design and evidence checklist', 'قائمة تصميم الورشة وأدلتها'], ['F029-02', 'course_info', 'fill', false, 'Conference programme and components', 'برنامج المؤتمر ومكوّناته'], ['F017-01', 'course_info', 'fill', false, 'Session times and eligible hours', 'أوقات الجلسات والساعات المحتسبة'],
  [null, 'assessments', 'upload', false, 'Pre-test', 'اختبار قبلي', x('The test given before the course, if there is one', 'الاختبار قبل الدورة إن وجد')], [null, 'assessments', 'upload', false, 'Post-test', 'اختبار بعدي', x('The test given after the course, if there is one', 'الاختبار بعد الدورة إن وجد')],
  [null, 'assessments', 'fill', true, 'Evaluation form', 'نموذج التقييم', x('Use our template or return your own', 'استخدم نموذجنا أو أعد نموذجك الخاص')], ['F017-03', 'assessments', 'fill', false, 'Learning outcomes and evidence', 'مخرجات التعلم وأدلتها'],
  [null, 'consent', 'upload', true, 'Trainer or author CV', 'السيرة الذاتية للمدرب أو المؤلف'], [null, 'consent', 'fill', true, 'Trainer consent form', 'نموذج موافقة المدرب'], [null, 'consent', 'fill', false, 'Photo consent form', 'نموذج الموافقة على التصوير'],
  [null, 'communications', 'upload', false, 'Message to learners before the course', 'رسالة للمتدربين قبل الدورة'], [null, 'communications', 'fill', false, 'Logistics and evaluation form', 'نموذج الترتيبات والتقييم'], ['F017-02', 'communications', 'fill', false, 'Participation and attendance record', 'سجل المشاركة والحضور'],
];

/** "ICPD-F025-01_BI_REVIEW.docx" gives F025-01 in both languages. */
export function readFileName(name: string) {
  const code = /ICPD[-_ ]?(F\d{3}-\d{2}|\d{3})(?!\d)/i.exec(name)?.[1].toUpperCase() ?? null; const lang = /[_-](EN|AR|BI)(?=[_.-])/i.exec(name)?.[1].toUpperCase();
  return { code, side: lang === 'AR' ? 'ar' as const : 'en' as const };
}
