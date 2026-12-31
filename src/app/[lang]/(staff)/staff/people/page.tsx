import { and, asc, desc, eq, inArray, max } from 'drizzle-orm';
import Link from 'next/link';
import { changeStaff, inviteStaff } from '@/actions/staff';
import { ActionForm, Field, FieldError, SelectField, Tick } from '@/components/ActionForm';
import { ExportLinks } from '@/components/ExportLinks';
import { Filters, pick } from '@/components/Filters';
import { Rows } from '@/components/ui';
import { db } from '@/db';
import { auditEvents, credentials, emailTokens, staffMembers, staffRole, users } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { ownerChoices, staffList, workCounts } from '@/lib/owners';
import { one as text, read, type PageParams } from '@/lib/page';
import { isFull, roleNames } from '@/lib/roles';
import { staffTitle } from '@/lib/staff-pages';
import { stamp } from '@/lib/stamp';

export const generateMetadata = staffTitle('/people');
export default async function Page({ params, searchParams }: PageParams) {
  const { lang } = await read(params); const say = words(lang); const s = await searchParams;
  const me = await requireStaff(lang, ['system']);
  const everyone = await db().select({ u: users, roles: staffMembers.roles }).from(staffMembers).innerJoin(users, eq(users.id, staffMembers.userId)).orderBy(asc(users.name));
  const ids = everyone.map((r) => r.u.id);
  const [events, passwords, links, work, list] = await Promise.all([
    db().select({ id: auditEvents.actorId, action: auditEvents.action, at: max(auditEvents.createdAt) }).from(auditEvents).where(and(inArray(auditEvents.actorId, ids), inArray(auditEvents.action, ['sign_in.succeeded', 'staff.activated']))).groupBy(auditEvents.actorId, auditEvents.action),
    db().select({ id: credentials.userId }).from(credentials).where(inArray(credentials.userId, ids)),
    db().select().from(emailTokens).where(and(inArray(emailTokens.userId, ids), eq(emailTokens.purpose, 'staff_invite'))).orderBy(desc(emailTokens.expiresAt)),
    workCounts(), staffList(),
  ]);
  const last = (id: string, action: string) => events.find((e) => e.id === id && e.action === action)?.at ?? null;
  const stateOf = (u: typeof users.$inferSelect) => (u.disabledAt ? 'removed' : !u.emailVerified ? 'invited' : !u.twoFactorEnabled ? 'no-phone' : 'active') as 'removed' | 'invited' | 'no-phone' | 'active';
  const states = { active: say('Active', 'نشط'), invited: say('Invitation not accepted yet', 'لم يقبل الدعوة بعد'), 'no-phone': say('Phone not connected yet', 'لم يربط الهاتف بعد'), removed: say('Not active, access removed', 'غير نشط، أُلغي وصوله') };
  const q = text(s.q).trim().toLowerCase().slice(0, 80); const role = pick(text(s.role), [...staffRole.enumValues, 'full']); const state = pick(text(s.state), Object.keys(states) as (keyof typeof states)[]);
  const rows = everyone.filter(({ u, roles }) => (!q || u.name.toLowerCase().includes(q) || u.email.includes(q)) && (!role || (role === 'full' ? isFull(roles) : roles.includes(role))) && (!state || stateOf(u) === state));
  const ticks = (picked: string[]) => staffRole.enumValues.map((r) => <Tick key={r} name="roles" value={r} defaultChecked={picked.includes(r)}>{roleNames[r][lang]}</Tick>);
  const one = (id: string, action: string, label: string) => <ActionForm compact lang={lang} action={changeStaff.bind(null, lang, id)} submit={label} busy="…" className="link-btn"><input type="hidden" name="do" value={action} /></ActionForm>;
  const fullTick = (on: boolean) => me.full && <Tick name="full" defaultChecked={on}>{say('Full access (every role)', 'صلاحية كاملة (كل الأدوار)')}</Tick>;
  const receiver = (id: string, form: string) => <SelectField name="to" id={`${form}-${id}`} label={say('Who takes over the work?', 'من يستلم العمل؟')} empty={say('Choose a member of staff', 'اختر موظفاً')} options={[...ownerChoices(list).filter(([x]) => x !== id), ['none', say('Nobody for now', 'لا أحد حالياً')]]} />;
  return (
    <section className="band sheet"><div className="wrap">
      <div className="title-line"><h1 className="acct-title">{say('Staff', 'الموظفون')}</h1><a className="btn" href="#invite">{say('Invite someone', 'دعوة موظف')}</a></div>
      <p>{say('You make a link, then send it by WhatsApp or email. Each person chooses their own password and connects their phone.', 'تنشئ الرابط ثم ترسله عبر واتساب أو البريد. ويختار كل شخص كلمة مروره بنفسه ويربط هاتفه.')}</p>
      <Filters lang={lang} path={`/${lang}/staff/people`} items={[{ name: 'q', label: say('Name or email', 'الاسم أو البريد'), value: q }, { name: 'state', label: say('Status', 'الحالة'), value: state ?? '', options: Object.entries(states) }, { name: 'role', label: say('Role', 'الدور'), value: role ?? '', options: [...staffRole.enumValues.map((r): [string, string] => [r, roleNames[r][lang]]), ['full', say('Full access', 'صلاحية كاملة')]] }]} />
      <p className="muted" role="status">{say(`Staff found: ${rows.length}`, `عدد الموظفين: ${rows.length}`)}</p><ExportLinks lang={lang} list="people" />
      {rows.map(({ u, roles }) => {
        const now = stateOf(u); const w = work(u.id); const busy = w.companies + w.enquiries + w.tasks > 0; const seen = last(u.id, 'sign_in.succeeded'), accepted = last(u.id, 'staff.activated'); const link = links.find((l) => l.userId === u.id && !l.usedAt);
        const locked = isFull(roles) && !me.full; const mine = u.id === me.user.id;
        return (
        <article className="group" key={u.id} id={`p-${u.id}`}>
          <div className="stack"><h2><bdi>{u.name}</bdi></h2><p><bdi>{u.email}</bdi></p><p><span className={`status ${now === 'active' ? 'active' : now === 'removed' ? '' : 'plainly'}`}>{states[now]}</span></p>
            <p className="muted">{isFull(roles) ? say('Full access', 'صلاحية كاملة') : roles.map((r) => roleNames[r][lang]).join(say(', ', '، '))}</p></div>
          <div className="stack">
            <Rows tight rows={[
              [say('Invitation', 'الدعوة'), u.emailVerified ? <>{say('Accepted', 'قُبلت')}{accepted && <span className="muted"> {stamp(accepted, lang)}</span>}</> : link ? link.expiresAt > new Date() ? <>{say('Not accepted. The link works until ', 'لم تُقبل. الرابط صالح حتى ')}{stamp(link.expiresAt, lang)}</> : say('Not accepted, and the link has expired', 'لم تُقبل، وانتهت صلاحية الرابط') : say('Not accepted, and there is no working link', 'لم تُقبل، ولا يوجد رابط صالح')],
              [say('Password', 'كلمة المرور'), passwords.some((p) => p.id === u.id) ? say('Set', 'تم تعيينها') : say('Not set yet', 'لم تُعيّن بعد')],
              [say('Phone', 'الهاتف'), u.twoFactorEnabled ? say('Connected', 'مرتبط') : say('Not connected', 'غير مرتبط')],
              [say('Last sign-in', 'آخر دخول'), seen ? stamp(seen, lang) : say('Never', 'لم يدخل بعد')],
              [say('Looks after', 'مسؤول عن'), busy ? !me.full ? say(`Companies: ${w.companies}, open enquiries: ${w.enquiries}`, `الشركات: ${w.companies}، الاستفسارات المفتوحة: ${w.enquiries}`) : <><Link href={`/${lang}/staff/clients?owner=${u.id}`}>{say(`Companies: ${w.companies}`, `الشركات: ${w.companies}`)}</Link>{say(', ', '، ')}<Link href={`/${lang}/staff/enquiries?status=all&owner=${u.id}`}>{say(`Open enquiries: ${w.enquiries}`, `الاستفسارات المفتوحة: ${w.enquiries}`)}</Link>{say(', ', '، ')}<Link href={`/${lang}/staff/tasks?who=${u.id}`}>{say(`Tasks: ${w.tasks}`, `المهام: ${w.tasks}`)}</Link></> : say('Nothing assigned', 'لا شيء مسند إليه')],
            ]} />
            {mine ? <p>{say('This is you. Another system manager can change your access. ', 'هذا حسابك. يمكن لمدير نظام آخر تغيير صلاحياتك. ')}<Link href={`/${lang}/staff/security`}>{say('Change my password', 'تغيير كلمة مروري')}</Link></p> : locked ? <p>{say('Only someone else with full access can change this account.', 'لا يغيّر هذا الحساب إلا شخص آخر يملك الصلاحية الكاملة.')}</p> : <>
              {!u.disabledAt && <details className="sure"><summary>{say('Name and roles', 'الاسم والأدوار')}</summary><ActionForm compact action={changeStaff.bind(null, lang, u.id)} submit={say('Save roles', 'حفظ الأدوار')} busy="…" className="btn line"><input type="hidden" name="do" value="roles" /><Field name="name" id={`name-${u.id}`} label={say('Full name', 'الاسم الكامل')} defaultValue={u.name} maxLength={120} dir="auto" autoComplete="off" /><fieldset className="inline"><legend>{say('Roles', 'الأدوار')}</legend>{ticks(isFull(roles) ? [] : roles)}{fullTick(isFull(roles))}</fieldset></ActionForm></details>}
              <div className="quiet-actions">
                {!u.disabledAt && !u.emailVerified && one(u.id, 'invite', say('New invitation link', 'رابط دعوة جديد'))}
                {!u.disabledAt && u.emailVerified && one(u.id, 'reset', say('Password reset link', 'رابط كلمة مرور جديدة'))}
                {!u.disabledAt && u.twoFactorEnabled && one(u.id, 'two-step', say('Lost phone: connect a new one', 'فقد الهاتف: ربط هاتف جديد'))}
                {u.disabledAt ? one(u.id, 'enable', say('Give access back', 'إعادة الوصول')) : !busy && one(u.id, 'disable', say('Remove access', 'إلغاء الوصول'))}
              </div></>}
            {busy && !locked && <details className="sure"><summary>{say('Hand over the work', 'تسليم العمل لموظف آخر')}</summary><p>{say('Moves the companies and enquiries they look after. The log still shows who did what.', 'ينقل الشركات والاستفسارات المسندة إليه. ويبقى في السجل من فعل ماذا.')}</p><ActionForm compact action={changeStaff.bind(null, lang, u.id)} submit={say('Hand over', 'تسليم العمل')} busy="…" className="btn line"><input type="hidden" name="do" value="hand-over" />{receiver(u.id, 'to')}</ActionForm></details>}
            {busy && !locked && !mine && !u.disabledAt && <details className="sure"><summary>{say('Remove access', 'إلغاء الوصول')}</summary><p>{say('They are signed out at once. Files and records stay, and their work goes to the person you choose.', 'يخرج من النظام فوراً. تبقى الملفات والسجلات، وينتقل عمله إلى من تختاره.')}</p><ActionForm compact action={changeStaff.bind(null, lang, u.id)} submit={say('Hand over and remove access', 'تسليم العمل وإلغاء الوصول')} busy="…"><input type="hidden" name="do" value="disable" />{receiver(u.id, 'off')}</ActionForm></details>}
          </div>
        </article>); })}
      <div className="group" id="invite">
        <h2>{say('Invite someone', 'دعوة موظف')}</h2>
        <ActionForm lang={lang} action={inviteStaff.bind(null, lang)} submit={say('Make invitation link', 'أنشئ رابط الدعوة')} busy={say('Working', 'جارٍ الإنشاء')} resetOnOk>
          <div className="pair"><Field name="name" label={say('Full name', 'الاسم الكامل')} maxLength={120} dir="auto" autoComplete="off" /><Field name="email" type="email" label={say('Work email', 'بريد العمل')} dir="ltr" maxLength={200} autoComplete="off" /></div>
          <SelectField name="language" label={say('Language of the invitation', 'لغة الدعوة')} options={[['en', 'English'], ['ar', 'العربية']]} defaultValue={lang} />
          <fieldset className="inline"><legend>{say('Roles', 'الأدوار')}</legend>{ticks([])}{fullTick(false)}<FieldError name="roles" /></fieldset>
        </ActionForm>
      </div>
    </div></section>
  );
}
