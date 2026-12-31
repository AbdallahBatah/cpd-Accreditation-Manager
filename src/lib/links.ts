import 'server-only';
import type { SharedLink } from './form';
import { mailReady, sendMail } from './mail';
import { site } from './site';
import { issueToken } from './tokens';

type Person = { id: string; name: string; email: string; language: string };
export type LinkKind = 'staff_invite' | 'client_invite' | 'staff_reset' | 'client_reset';
const how = {
  staff_invite: { purpose: 'staff_invite', path: '/staff/accept', mail: 'invite', hours: 72 },
  client_invite: { purpose: 'client_invite', path: '/account/accept', mail: 'clientInvite', hours: 168 },
  // Longer than a reset someone asks for themselves, because it has to be passed on by hand.
  staff_reset: { purpose: 'reset_password', path: '/staff/reset', mail: 'resetByStaff', hours: 24 },
  client_reset: { purpose: 'reset_password', path: '/account/reset', mail: 'resetByStaff', hours: 24 },
} as const;

/** The transaction that also saves and logs the change makes the code; this turns it into something to hand over. */
export const newCode = (kind: LinkKind, userId: string, tx?: Parameters<typeof issueToken>[2]) => issueToken(userId, how[kind].purpose, tx, how[kind].hours);

export async function handOver(kind: LinkKind, to: Person, code: string): Promise<SharedLink> {
  const h = how[kind]; const ar = to.language === 'ar'; const invite = kind.endsWith('invite');
  const path = `${h.path}?token=${code}`;
  const url = `${site.url}/${ar ? 'ar' : 'en'}${path}`;
  const days = h.hours / 24;
  const subject = invite ? (ar ? 'دعوتك إلى International CPD' : 'Your invitation to International CPD') : (ar ? 'رابط كلمة مرور جديدة' : 'Link to choose a new password');
  const message = ar
    ? `مرحباً ${to.name}،\n${invite ? 'هذه دعوتك لفتح حسابك في International CPD. اختر كلمة مرورك من هذا الرابط:' : 'اختر كلمة مرور جديدة لحسابك في International CPD من هذا الرابط:'}\n${url}\nيعمل الرابط مرة واحدة خلال ${days === 1 ? '24 ساعة' : `${days} أيام`}. لا ترسله إلى أي شخص آخر.`
    : `Hello ${to.name},\n${invite ? 'This is your invitation to International CPD. Choose your password here:' : 'Choose a new password for your International CPD account here:'}\n${url}\nThe link works once, within ${days === 1 ? '24 hours' : `${days} days`}. Please do not pass it on.`;
  const emailed = mailReady() ? await sendMail(h.mail, to, path) : null;
  return { url, name: to.name, email: to.email, subject, message, days, emailed };
}
