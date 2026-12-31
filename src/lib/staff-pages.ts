import type { T } from './i18n';
import type { roleNames } from './roles';

type Role = keyof typeof roleNames;
export const staffPages: { href: string; label: T; roles: Role[] }[] = [
  { href: '/applications', label: { en: 'Applications', ar: 'الطلبات' }, roles: ['sales', 'finance', 'administration'] },
  { href: '/enquiries', label: { en: 'Enquiries', ar: 'الاستفسارات' }, roles: ['sales', 'administration'] },
  { href: '/clients', label: { en: 'Client accounts', ar: 'حسابات العملاء' }, roles: ['sales', 'finance', 'administration'] },
  { href: '/people', label: { en: 'Staff', ar: 'الموظفون' }, roles: ['system'] },
  { href: '/events', label: { en: 'Activity log', ar: 'سجل الأحداث' }, roles: ['system'] },
];
