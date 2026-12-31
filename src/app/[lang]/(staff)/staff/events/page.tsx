import { desc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { auditEvents, users } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { stamp } from '@/lib/stamp';

const names: Record<string, [string, string]> = {
  'account.registered': ['Registered an account', 'سجّل حساباً'], 'account.email_confirmed': ['Confirmed their email', 'أكّد بريده'],
  'sign_in.succeeded': ['Signed in', 'سجّل الدخول'], 'sign_in.failed': ['Sign-in failed', 'فشل تسجيل دخول'], 'sign_in.blocked': ['Sign-in blocked after too many tries', 'حُظر الدخول بعد محاولات كثيرة'], 'sign_in.second_step_failed': ['Second step failed', 'فشلت الخطوة الثانية'], sign_out: ['Signed out', 'سجّل الخروج'], 'sessions.ended_elsewhere': ['Signed out other devices', 'سجّل خروج الأجهزة الأخرى'],
  'password.reset_requested': ['A password reset was requested', 'طُلبت إعادة كلمة المرور'], 'password.reset': ['Chose a new password', 'اختار كلمة مرور جديدة'], 'password.changed': ['Changed their password', 'غيّر كلمة المرور'],
  'profile.updated': ['Changed their details', 'عدّل بياناته'], 'access.refused': ['Access refused', 'رُفض الوصول'], 'enquiry.status': ['Changed an enquiry', 'غيّر حالة استفسار'],
  'application.started': ['Started an application', 'بدأ طلباً'], 'application.status': ['Moved an application', 'غيّر حالة طلب'], 'application.replied': ['Answered a point', 'أجاب عن نقطة'], 'application.point_settled': ['Settled a point', 'أغلق نقطة'], 'activity.added': ['Added an activity', 'أضاف نشاطاً'], 'activity.removed': ['Removed an activity', 'حذف نشاطاً'], 'activity.corrected': ['Corrected an activity', 'صحّح بيانات نشاط'],
  'evidence.added': ['Added a file', 'أضاف ملفاً'], 'evidence.removed': ['Removed a file', 'حذف ملفاً'], 'evidence.opened': ['Opened a file', 'فتح ملفاً'], 'evidence.infected': ['A harmful file was blocked', 'مُنع ملف ضار'],
  'staff.invited': ['Invited staff', 'دعا موظفاً'], 'staff.invited_again': ['Sent a new invitation', 'أرسل دعوة جديدة'], 'staff.invited_from_console': ['Invited from the console', 'دعوة من لوحة الأوامر'], 'staff.activated': ['Set up a staff account', 'أكمل إعداد حساب موظف'], 'staff.two_step_on': ['Connected a phone', 'ربط هاتفاً'], 'staff.two_step_reset': ['Disconnected a lost phone', 'فصل هاتفاً مفقوداً'], 'staff.roles_changed': ['Changed roles', 'غيّر الأدوار'], 'staff.disabled': ['Removed access', 'ألغى الوصول'], 'staff.enabled': ['Gave access back', 'أعاد الوصول'],
};

export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  await requireStaff(lang, ['system']);
  const rows = await db().select({ e: auditEvents, who: users.email, subject: sql<string | null>`(select s.email from app_users s where s.id = ${auditEvents.subjectId})` })
    .from(auditEvents).leftJoin(users, eq(users.id, auditEvents.actorId)).orderBy(desc(auditEvents.createdAt)).limit(200);
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Activity log', 'سجل الأحداث')}</h1>
      <p style={{ marginBottom: '1.6rem' }}>{say('The latest 200 events. Nobody can edit or delete them from here.', 'آخر 200 حدث. لا يمكن لأحد تعديلها أو حذفها من هنا.')}</p>
      <div className="scroll" tabIndex={0} role="region" aria-label={say('Activity log', 'سجل الأحداث')}><table>
        <thead><tr><th>{say('When', 'الوقت')}</th><th>{say('Who', 'من')}</th><th>{say('What', 'ماذا')}</th><th>{say('Details', 'التفاصيل')}</th></tr></thead>
        <tbody>{rows.map(({ e, who, subject }) => <tr key={e.id}><td>{stamp(e.createdAt, lang)}</td><td><bdi>{who ?? say('Not signed in', 'غير مسجل')}</bdi></td><td>{names[e.action]?.[lang === 'ar' ? 1 : 0] ?? e.action}</td><td dir="ltr" className="muted">{[subject !== who && subject, e.detail && Object.entries(e.detail).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`).join('; ')].filter(Boolean).join(' / ')}</td></tr>)}</tbody>
      </table></div>
    </div></section>
  );
}
