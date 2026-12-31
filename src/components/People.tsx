import { addMember, changeMember } from '@/actions/clients';
import { clientRole, type memberships, type users } from '@/db/schema';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { ActionForm, Field, SelectField } from './ActionForm';

type Person = { u: typeof users.$inferSelect; m: typeof memberships.$inferSelect };

/** Everyone who can sign in to one client or provider account, and a form to add another. */
export function People({ lang, orgId, people, manage, waiting }: { lang: Lang; orgId: string; people: Person[]; manage: boolean; waiting?: boolean }) {
  const say = words(lang); const optional = say('(optional)', '(اختياري)');
  const names: Record<string, string> = { owner: say('Account owner', 'صاحب الحساب'), editor: say('Issues certificates and prepares applications', 'يصدر الشهادات ويجهّز الطلبات'), finance: say('Sees progress and fees only', 'يرى التقدم والرسوم فقط'), reader: say('Can only read', 'اطلاع فقط') };
  const choices = clientRole.enumValues.filter((r) => r !== 'owner').map((r): [string, string] => [r, names[r]]);
  const act = (userId: string, what: string, label: string) => <ActionForm compact lang={lang} action={changeMember.bind(null, lang, orgId, userId)} submit={label} busy="…" className="link-btn"><input type="hidden" name="do" value={what} /></ActionForm>;
  return (
    <>
      {people.map(({ u, m }) => (
        <article className="group" key={u.id}>
          <div className="stack"><h2><bdi>{u.name}</bdi></h2><p><bdi>{u.email}</bdi></p><p className="muted">{names[m.role]}{m.jobTitle && <>, <bdi>{m.jobTitle}</bdi></>}<br />{u.disabledAt ? say('Access removed', 'أُلغي الوصول') : u.emailVerified ? say('Active', 'نشط') : say('Has not opened the account yet', 'لم يفعّل الحساب بعد')}</p></div>
          {manage ? <div className="stack">
            {m.role !== 'owner' && !u.disabledAt && <ActionForm compact action={changeMember.bind(null, lang, orgId, u.id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><input type="hidden" name="do" value="role" /><SelectField name="role" id={`role-${u.id}`} label={say('What they can do', 'الصلاحية')} options={choices} defaultValue={m.role} /></ActionForm>}
            <details className="sure"><summary>{say('Edit name and email', 'تعديل الاسم والبريد')}</summary><ActionForm compact action={changeMember.bind(null, lang, orgId, u.id)} submit={say('Save', 'حفظ')} busy="…" className="btn line"><input type="hidden" name="do" value="edit" />
              <div className="pair"><Field name="name" id={`pn-${u.id}`} label={say('Full name', 'الاسم الكامل')} defaultValue={u.name} maxLength={120} dir="auto" autoComplete="off" /><Field name="email" id={`pe-${u.id}`} type="email" label={say('Email', 'البريد الإلكتروني')} defaultValue={u.email} maxLength={200} dir="ltr" autoComplete="off" /></div>
              <div className="pair"><Field name="jobTitle" id={`pj-${u.id}`} label={say('Role in the organisation', 'الصفة في المؤسسة')} optional={optional} defaultValue={m.jobTitle ?? ''} maxLength={120} dir="auto" autoComplete="off" /><SelectField name="language" id={`pl-${u.id}`} label={say('Language of messages', 'لغة الرسائل')} options={[['en', 'English'], ['ar', 'العربية']]} defaultValue={u.language} /></div></ActionForm></details>
            <div className="quiet-actions">
              {!u.disabledAt && (u.emailVerified ? act(u.id, 'reset', say('Password reset link', 'رابط كلمة مرور جديدة')) : !(waiting && m.role === 'owner') && act(u.id, 'invite', say('New invitation link', 'رابط دعوة جديد')))}
              {u.disabledAt ? act(u.id, 'enable', say('Give access back', 'إعادة الوصول')) : act(u.id, 'disable', say('Remove access', 'إلغاء الوصول'))}
            </div></div> : <span />}
        </article>
      ))}
      {manage && <div className="group" id="add-person"><div className="stack"><h2>{say('Add another person', 'إضافة شخص آخر')}</h2><p className="muted">{say('They sign in to this same account with their own email and password.', 'يدخل إلى الحساب نفسه ببريده وكلمة مروره.')}</p></div>
        <ActionForm lang={lang} action={addMember.bind(null, lang, orgId)} submit={say('Make invitation link', 'أنشئ رابط الدعوة')} busy={say('Working', 'جارٍ الإنشاء')} resetOnOk>
          <div className="pair"><Field name="name" id="person-name" label={say('Full name', 'الاسم الكامل')} maxLength={120} dir="auto" autoComplete="off" /><Field name="email" id="person-email" type="email" label={say('Email', 'البريد الإلكتروني')} maxLength={200} dir="ltr" autoComplete="off" /></div>
          <div className="pair"><SelectField name="role" id="person-role" label={say('What they can do', 'الصلاحية')} options={choices} defaultValue="editor" /><SelectField name="language" id="person-language" label={say('Language of the invitation', 'لغة الدعوة')} options={[['en', 'English'], ['ar', 'العربية']]} defaultValue={lang} /></div>
          <Field name="jobTitle" id="person-job" label={say('Role in the organisation', 'الصفة في المؤسسة')} optional={optional} maxLength={120} dir="auto" autoComplete="off" />
        </ActionForm></div>}
    </>
  );
}
