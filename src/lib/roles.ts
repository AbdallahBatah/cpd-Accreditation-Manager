import type { T } from './i18n';

export const roleNames: Record<'sales' | 'finance' | 'administration' | 'system', T> = {
  sales: { en: 'Sales', ar: 'المبيعات' },
  finance: { en: 'Finance', ar: 'المالية' },
  administration: { en: 'Administration', ar: 'الإدارة' },
  system: { en: 'System manager', ar: 'مدير النظام' },
};

/** The person who settles the money must not be the one who checks the application, and whoever controls access sees no client work. */
export const rolesClash = (roles: string[]) => (roles.includes('system') && roles.length > 1) || (roles.includes('finance') && roles.includes('administration'));

/** Every role at once. Only someone who has it can give it, except for the very first person (see takeFullAccess). */
export const isFull = (roles: string[]) => Object.keys(roleNames).every((r) => roles.includes(r));

/** Complaints, appeals and privacy requests may be about sales work, so sales staff do not see them. */
export const salesKinds = ['quotation', 'question', 'renewal'] as const;
export const mayRead = (roles: string[], kind: string) => roles.includes('administration') || (roles.includes('sales') && (salesKinds as readonly string[]).includes(kind));
