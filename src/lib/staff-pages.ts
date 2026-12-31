import type { Metadata } from 'next';
import { asLang, type T } from './i18n';
import { isFull, type roleNames } from './roles';

type Role = keyof typeof roleNames;
type StaffPage = { href: string; icon: string; label: T; text: T; /** "full" pages open only for accounts with every role. */ roles: Role[] | 'full' };
const x = (en: string, ar: string): T => ({ en, ar });

export const staffMenu: { title: T; pages: StaffPage[] }[] = [
  { title: x('Work', 'العمل'), pages: [
    { href: '/applications', icon: 'applications', label: x('Applications', 'الطلبات'), text: x('Quotations, payment and missing items', 'عروض الأسعار والدفع والنواقص'), roles: ['sales', 'finance', 'administration'] },
    { href: '/tasks', icon: 'tasks', label: x('Tasks', 'المهام'), text: x('What each person must do, and when', 'المطلوب من كل موظف وموعده'), roles: ['sales', 'finance', 'administration'] },
    { href: '/leads', icon: 'leads', label: x('Sales', 'المبيعات'), text: x('Each lead from first contact to closed deal', 'كل عميل محتمل حتى إتمام الصفقة'), roles: ['sales'] },
    { href: '/messages', icon: 'messages', label: x('Messages', 'المحادثات'), text: x('Every conversation with providers', 'كل محادثات المزوّدين'), roles: ['sales', 'finance', 'administration'] },
    { href: '/enquiries', icon: 'enquiries', label: x('Enquiries', 'الاستفسارات'), text: x('Messages from the contact form', 'رسائل نموذج التواصل'), roles: ['sales', 'administration'] },
    { href: '/clients', icon: 'clients', label: x('Client accounts', 'حسابات العملاء'), text: x('Invite clients and reset their passwords', 'دعوة العملاء وإعادة كلمات المرور'), roles: ['sales', 'finance', 'administration'] },
  ] },
  { title: x('Accreditation', 'الاعتماد'), pages: [
    { href: '/providers', icon: 'providers', label: x('Providers', 'المزوّدون'), text: x('Status, payment, accounts and files', 'الحالة والدفع والحسابات والملفات'), roles: 'full' },
    { href: '/courses', icon: 'courses', label: x('Accredited courses', 'الدورات المعتمدة'), text: x('Each provider’s courses, open to public checks', 'دورات كل مزوّد، ويمكن للجمهور التحقق منها'), roles: 'full' },
    { href: '/certificates', icon: 'certificates', label: x('Certificates', 'الشهادات'), text: x('Issue, find, correct and revoke', 'إصدار وبحث وتصحيح وإلغاء'), roles: 'full' },
    { href: '/course-requests', icon: 'requests', label: x('Course requests', 'طلبات الدورات'), text: x('New courses sent by providers', 'دورات جديدة أرسلها المزوّدون'), roles: ['administration', 'finance'] },
    { href: '/library', icon: 'library', label: x('Resources and templates', 'الموارد والقوالب'), text: x('Policies, forms and what providers return', 'السياسات والنماذج وما يعيده المزوّدون'), roles: 'full' },
    { href: '/agreements', icon: 'agreements', label: x('Agreements', 'الاتفاقيات'), text: x('Send for signature and follow up', 'إرسال للتوقيع ومتابعة'), roles: ['administration'] },
    { href: '/designs', icon: 'designs', label: x('Certificate designs', 'تصاميم الشهادات'), text: x('Ready designs and uploaded ones', 'التصاميم الجاهزة والمرفوعة'), roles: 'full' },
    { href: '/surveys', icon: 'surveys', label: x('Learner ratings', 'تقييمات المتدربين'), text: x('Stars for companies, trainers and CPD', 'نجوم للشركات والمدربين وCPD'), roles: 'full' },
  ] },
  { title: x('Money', 'المالية'), pages: [
    { href: '/finance', icon: 'finance', label: x('Money received', 'التحصيل'), text: x('What each company paid and still owes', 'ما دفعته كل شركة وما بقي عليها'), roles: ['finance'] },
    { href: '/invoices', icon: 'invoices', label: x('Invoices', 'الفواتير'), text: x('Proforma and final invoices', 'الفواتير المبدئية والنهائية'), roles: ['finance'] },
    { href: '/reports', icon: 'reports', label: x('Monthly report', 'التقرير الشهري'), text: x('Income and debts by month', 'الإيرادات والديون حسب الشهر'), roles: ['finance'] },
    { href: '/rules', icon: 'rules', label: x('Packages and rules', 'الباقات والقواعد'), text: x('Packages, referral discount and reminders', 'الباقات وخصم الإحالة والتذكيرات'), roles: 'full' },
  ] },
  { title: x('Website', 'الموقع'), pages: [
    { href: '/content', icon: 'content', label: x('Website content', 'محتوى الموقع'), text: x('Wording, pages and questions', 'النصوص والصفحات والأسئلة'), roles: ['administration', 'system'] },
    { href: '/settings', icon: 'settings', label: x('Settings', 'الإعدادات'), text: x('Contact details and who can open accounts', 'بيانات التواصل وفتح الحسابات'), roles: ['administration', 'system'] },
  ] },
  { title: x('Control', 'التحكم'), pages: [
    { href: '/people', icon: 'people', label: x('Staff', 'الموظفون'), text: x('Invitations, roles and passwords', 'الدعوات والأدوار وكلمات المرور'), roles: ['system'] },
    { href: '/performance', icon: 'performance', label: x('Performance', 'أداء الموظفين'), text: x('What each member of staff has done', 'ما أنجزه كل موظف'), roles: 'full' },
    { href: '/events', icon: 'events', label: x('Activity log', 'سجل الأحداث'), text: x('Who did what, and when', 'من فعل ماذا ومتى'), roles: ['system'] },
  ] },
];
export const mayOpen = (page: StaffPage, roles: string[]) => (page.roles === 'full' ? isFull(roles) : page.roles.some((r) => roles.includes(r)));
export const menuFor = (roles: string[]) => staffMenu.map((g) => ({ ...g, pages: g.pages.filter((p) => mayOpen(p, roles)) })).filter((g) => g.pages.length);

/** The browser title of a staff page is its name in the menu. */
export const staffTitle = (href: string) => async ({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> =>
  ({ title: staffMenu.flatMap((g) => g.pages).find((p) => p.href === href)?.label[asLang((await params).lang)] });
