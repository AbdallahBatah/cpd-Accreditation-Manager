import type { T } from '@/lib/i18n';
type Item = { href: string; label: T };

type Described = Item & { text: T };

/** The header menu. An entry with a `panel` opens a mega menu; the others are plain links. */
export type MenuEntry = { label: T; href: string; panel?: 'categories' | 'process' | 'check' };
export const menu: MenuEntry[] = [
  { label: { en: 'Accreditation', ar: 'الاعتماد' }, href: '/accreditation', panel: 'categories' },
  { label: { en: 'How it works', ar: 'كيف نعمل' }, href: '/how-it-works', panel: 'process' },
  { label: { en: 'Check and learn', ar: 'تحقّق وتعرّف' }, href: '/verify', panel: 'check' },
  { label: { en: 'Trainers', ar: 'المدربون' }, href: '/trainer-certification' },
  { label: { en: 'About', ar: 'من نحن' }, href: '/about' },
];

export const processLinks: Described[] = [
  { href: '/how-it-works', label: { en: 'The four stages', ar: 'المراحل الأربع' }, text: { en: 'From quotation to independent decision', ar: 'من عرض السعر إلى القرار المستقل' } },
  { href: '/who-can-apply', label: { en: 'Who can apply', ar: 'من يمكنه التقديم' }, text: { en: 'What we ask of providers in any country', ar: 'ما نطلبه من الجهات في أي بلد' } },
  { href: '/readiness', label: { en: 'Evidence checklist', ar: 'قائمة الأدلة المطلوبة' }, text: { en: 'What to prepare for your category', ar: 'ما تجهّزه حسب فئتك' } },
  { href: '/after-accreditation', label: { en: 'After accreditation', ar: 'بعد الاعتماد' }, text: { en: 'Using the mark, changes and renewal', ar: 'استخدام العلامة والتغييرات والتجديد' } },
  { href: '/benefits', label: { en: 'Benefits', ar: 'المزايا' }, text: { en: 'What accreditation gives your organisation', ar: 'ما يقدمه الاعتماد لمؤسستك' } },
  { href: '/complaints-and-appeals', label: { en: 'Complaints and appeals', ar: 'الشكاوى والتظلّمات' }, text: { en: 'What to do if something went wrong', ar: 'ماذا تفعل إذا وقع خطأ' } },
];

export const checkLinks: Described[] = [
  { href: '/providers', label: { en: 'Provider directory', ar: 'دليل المزوّدين' }, text: { en: 'Organisations that agreed to be listed', ar: 'المؤسسات التي وافقت على إدراجها' } },
  { href: '/calendar', label: { en: 'Course calendar', ar: 'تقويم الدورات' }, text: { en: 'Coming dates of accredited courses', ar: 'مواعيد الدورات المعتمدة القادمة' } },
  { href: '/my-certificates', label: { en: 'My certificates and hours', ar: 'شهاداتي وساعاتي' }, text: { en: 'For learners: everything issued to your email', ar: 'للمتدربين: كل ما صدر لبريدك' } },
  { href: '/learners', label: { en: 'For learners and employers', ar: 'للمتعلمين وأصحاب العمل' }, text: { en: 'What our mark does and does not mean', ar: 'ما تعنيه علامتنا وما لا تعنيه' } },
  { href: '/resources', label: { en: 'CPD hours and resources', ar: 'ساعات CPD والموارد' }, text: { en: 'Work out the learning hours in a timetable', ar: 'احسب ساعات التعلّم من جدولك' } },
  { href: '/faq', label: { en: 'Questions and answers', ar: 'أسئلة وأجوبة' }, text: { en: 'Short answers before you apply', ar: 'إجابات قصيرة قبل التقديم' } },
];

export const footerNav: { title: T; items: Item[] }[] = [
  {
    title: { en: 'Accreditation', ar: 'الاعتماد' },
    items: [
      { href: '/accreditation', label: { en: 'Nine accreditation categories', ar: 'فئات الاعتماد التسع' } },
      { href: '/trainer-certification', label: { en: 'Trainer certification', ar: 'اعتماد المدربين' } },
      { href: '/how-it-works', label: { en: 'How it works', ar: 'كيف نعمل' } },
      { href: '/who-can-apply', label: { en: 'Who can apply', ar: 'من يمكنه التقديم' } },
      { href: '/readiness', label: { en: 'Evidence checklist', ar: 'قائمة الأدلة المطلوبة' } },
      { href: '/after-accreditation', label: { en: 'After accreditation', ar: 'بعد الاعتماد' } },
    ],
  },
  {
    title: { en: 'Check and learn', ar: 'تحقّق وتعرّف' },
    items: [
      { href: '/verify', label: { en: 'Verify an accreditation', ar: 'التحقق من اعتماد' } },
      { href: '/providers', label: { en: 'Provider directory', ar: 'دليل المزوّدين' } },
      { href: '/calendar', label: { en: 'Course calendar', ar: 'تقويم الدورات' } },
      { href: '/my-certificates', label: { en: 'My certificates', ar: 'شهاداتي' } },
      { href: '/learners', label: { en: 'For learners and employers', ar: 'للمتعلمين وأصحاب العمل' } },
      { href: '/resources', label: { en: 'CPD hours and resources', ar: 'ساعات CPD والموارد' } },
      { href: '/faq', label: { en: 'Questions and answers', ar: 'أسئلة وأجوبة' } },
    ],
  },
  {
    title: { en: 'Company', ar: 'الشركة' },
    items: [
      { href: '/about', label: { en: 'About us', ar: 'من نحن' } },
      { href: '/contact', label: { en: 'Contact', ar: 'تواصل معنا' } },
      { href: '/complaints-and-appeals', label: { en: 'Complaints and appeals', ar: 'الشكاوى والتظلّمات' } },
      { href: '/privacy', label: { en: 'Privacy', ar: 'الخصوصية' } },
      { href: '/terms', label: { en: 'Terms of use', ar: 'شروط الاستخدام' } },
      { href: '/cookies', label: { en: 'Cookies', ar: 'ملفات الارتباط' } },
      { href: '/accessibility', label: { en: 'Accessibility', ar: 'إتاحة الوصول' } },
    ],
  },
];
