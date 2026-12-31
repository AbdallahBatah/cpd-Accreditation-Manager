import type { T } from '@/lib/i18n';
type Item = { href: string; label: T };

export const mainNav: Item[] = [
  { href: '/accreditation', label: { en: 'Accreditation', ar: 'الاعتماد' } },
  { href: '/trainer-certification', label: { en: 'Trainers', ar: 'المدربون' } },
  { href: '/how-it-works', label: { en: 'How it works', ar: 'كيف نعمل' } },
  { href: '/benefits', label: { en: 'Benefits', ar: 'المزايا' } },
  { href: '/resources', label: { en: 'Resources', ar: 'الموارد' } },
  { href: '/about', label: { en: 'About', ar: 'من نحن' } },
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
