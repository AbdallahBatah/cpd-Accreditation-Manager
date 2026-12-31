import { asc, eq } from 'drizzle-orm';
import { changeStaff, inviteStaff } from '@/actions/staff';
import { ActionForm, Field, FieldError, SelectField, Tick } from '@/components/ActionForm';
import { db } from '@/db';
import { staffMembers, staffRole, users } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { isFull, roleNames } from '@/lib/roles';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/people');
export default async function Page({ params }: PageParams) {
  const { lang } = await read(params); const say = words(lang);
  const me = await requireStaff(lang, ['system']);
  const rows = await db().select({ u: users, roles: staffMembers.roles }).from(staffMembers).innerJoin(users, eq(users.id, staffMembers.userId)).orderBy(asc(users.name));
  const ticks = (picked: string[]) => staffRole.enumValues.map((r) => <Tick key={r} name="roles" value={r} defaultChecked={picked.includes(r)}>{roleNames[r][lang]}</Tick>);
  const one = (id: string, action: string, label: string) => <ActionForm compact lang={lang} action={changeStaff.bind(null, lang, id)} submit={label} busy="…" className="link-btn"><input type="hidden" name="do" value={action} /></ActionForm>;
  const fullTick = (on: boolean) => me.full && <Tick name="full" defaultChecked={on}>{say('Full access (every role)', 'صلاحية كاملة (كل الأدوار)')}</Tick>;
  return (
    <section className="band sheet"><div className="wrap">
      <h1 className="acct-title">{say('Staff', 'الموظفون')}</h1>
      <p>{say('You make a link, then send it by WhatsApp or email. Each person chooses their own password and connects their phone.', 'تنشئ الرابط ثم ترسله عبر واتساب أو البريد. ويختار كل شخص كلمة مروره بنفسه ويربط هاتفه.')} <a href="#invite">{say('Invite someone', 'دعوة موظف')}</a></p>
      {rows.map(({ u, roles }) => (
        <article className="group" key={u.id}>
          <div className="stack"><h2><bdi>{u.name}</bdi></h2><p><bdi>{u.email}</bdi></p>
            <p className="muted">{u.disabledAt ? say('Access removed', 'أُلغي الوصول') : !u.emailVerified ? say('Invited, not set up yet', 'مدعو ولم يُكمل الإعداد') : u.twoFactorEnabled ? say('Active, phone connected', 'نشط والهاتف مرتبط') : say('Phone not connected yet', 'لم يُربط الهاتف بعد')}</p></div>
          {u.id === me.user.id ? <p>{isFull(roles) ? say('Full access', 'صلاحية كاملة') : roles.map((r) => roleNames[r][lang]).join(say(', ', '، '))}. {say('This is you. Another system manager can change your access.', 'هذا حسابك. يمكن لمدير نظام آخر تغيير صلاحياتك.')}</p> : isFull(roles) && !me.full ? <p>{say('Full access. Only someone else with full access can change this account.', 'صلاحية كاملة. لا يغيّر هذا الحساب إلا شخص آخر يملكها.')}</p> : (
            <div className="stack">
              {!u.disabledAt && <ActionForm compact action={changeStaff.bind(null, lang, u.id)} submit={say('Save roles', 'حفظ الأدوار')} busy="…" className="btn line"><input type="hidden" name="do" value="roles" /><fieldset className="inline"><legend>{say('Roles', 'الأدوار')}</legend>{ticks(isFull(roles) ? [] : roles)}{fullTick(isFull(roles))}</fieldset></ActionForm>}
              <div className="quiet-actions">
                {!u.disabledAt && !u.emailVerified && one(u.id, 'invite', say('New invitation link', 'رابط دعوة جديد'))}
                {!u.disabledAt && u.emailVerified && one(u.id, 'reset', say('Password reset link', 'رابط كلمة مرور جديدة'))}
                {!u.disabledAt && u.twoFactorEnabled && one(u.id, 'two-step', say('Lost phone: connect a new one', 'فقد الهاتف: ربط هاتف جديد'))}
                {u.disabledAt ? one(u.id, 'enable', say('Give access back', 'إعادة الوصول')) : one(u.id, 'disable', say('Remove access', 'إلغاء الوصول'))}
              </div>
            </div>
          )}
        </article>
      ))}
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
