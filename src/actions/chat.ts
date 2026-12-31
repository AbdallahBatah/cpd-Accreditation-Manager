'use server';

import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { db } from '@/db';
import { conversations, messages, providers, staffMembers, users } from '@/db/schema';
import { requireClient, requireStaff } from '@/lib/access';
import { isId } from '@/lib/applications';
import { field, webAddress, words, type FormState } from '@/lib/form';
import { asLang, type Lang } from '@/lib/i18n';
import { peopleOf } from '@/lib/jobs';
import { sendMail, tellStaff } from '@/lib/mail';
import { providerOf } from '@/lib/providers';
import { tooMany } from '@/lib/throttle';

const STAFF = ['sales', 'finance', 'administration'] as const;
/** Which side is writing, and to which company's conversation. A client's company always comes from their own account. */
async function side(lang: Lang, providerId: string | null) {
  if (providerId) { const me = await requireStaff(lang, [...STAFF]); const [p] = isId(providerId) ? await db().select().from(providers).where(eq(providers.id, providerId)) : []; return p ? { me, p, staff: true as const } : null; }
  const me = await requireClient(lang); const p = await providerOf(me.organisation.id); return p && me.membership.role !== 'reader' ? { me, p, staff: false as const } : null;
}

export async function sendMessage(langIn: string, providerId: string | null, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); const w = await side(lang, providerId); if (!w) return { message: say('Your role does not allow this.', 'صلاحيتك لا تسمح بذلك.') };
  const asked = field(d, 'kind', 10); const kind = asked === 'call' ? 'call' as const : asked === 'internal' && w.staff ? 'internal' as const : 'text' as const; const body = field(d, 'body', 4000); const errors: Record<string, string> = {};
  const typed = field(d, 'link', 500), link = typed ? webAddress(typed) : null, at = field(d, 'callAt', 40), callAt = at ? new Date(at) : null;
  if (kind !== 'call' && !body) errors.body = say('Write your message.', 'اكتب رسالتك.');
  if (kind === 'call') { if (!callAt || Number.isNaN(+callAt) || +callAt < Date.now() - 600_000 || +callAt > Date.now() + 366 * 86_400_000) errors.when = say('Choose a time from now on.', 'اختر وقتاً من الآن فصاعداً.'); if (typed && !link) errors.link = say('Paste the full meeting link.', 'الصق رابط الاجتماع كاملاً.'); }
  if (Object.keys(errors).length) return { errors };
  if (kind !== 'internal' && w.staff && !w.p.organisationId) return { message: say('This company has no account yet, so it cannot read messages. Invite it first.', 'لا يوجد حساب لهذه الشركة بعد، فلن تقرأ الرسائل. أرسل لها دعوة أولاً.') };
  if (await tooMany(`chat:${w.me.user.id}`, 60, 10)) return { message: say('Too many messages in a short time. Try again in a few minutes.', 'رسائل كثيرة في وقت قصير. حاول بعد دقائق.') };
  const key = field(d, 'key', 40); const id = isId(key) ? key : randomUUID(); const p = w.p;
  const first = await db().transaction(async (tx) => {
    await tx.insert(conversations).values({ providerId: p.id }).onConflictDoNothing();
    const [c] = await tx.select().from(conversations).where(eq(conversations.providerId, p.id)).for('update');
    const [row] = await tx.insert(messages).values({ id, providerId: p.id, authorId: w.me.user.id, fromStaff: w.staff, kind, body, link: kind === 'call' ? link : null, callAt: kind === 'call' ? callAt : null }).onConflictDoNothing().returning({ id: messages.id });
    if (!row || kind === 'internal') return false;
    await tx.update(conversations).set({ lastAt: new Date(), ...(w.staff ? { clientUnread: true, staffUnread: false } : { staffUnread: true, clientUnread: false }) }).where(eq(conversations.providerId, p.id));
    return w.staff ? !c.clientUnread : !c.staffUnread;
  });
  // One email until the other side has read it, however many messages follow.
  if (first) after(async () => {
    try {
      if (w.staff) { for (const x of await peopleOf(p.organisationId, ['owner', 'editor'])) await sendMail('newMessage', x, '/account/messages'); return; }
      const [o] = p.ownerId ? await db().select({ email: users.email, name: users.name, language: users.language, off: users.disabledAt, roles: staffMembers.roles }).from(users).innerJoin(staffMembers, eq(staffMembers.userId, users.id)).where(eq(users.id, p.ownerId)) : [];
      if (o && !o.off) await sendMail('staffMessage', o, `/staff/messages?c=${p.id}`, [p.name]); else await tellStaff('staffMessage', ['sales', 'administration'], `/staff/messages?c=${p.id}`);
    } catch (e) { console.error('Could not tell about a message:', e instanceof Error ? e.message.slice(0, 200) : 'unknown error'); }
  });
  revalidatePath(w.staff ? `/${lang}/staff/messages` : `/${lang}/account/messages`);
  return { ok: true };
}

/** Called by the open page, never while it is only being prepared, so a message is read only when somebody has it on screen. */
export async function markRead(langIn: string, providerId: string | null): Promise<void> {
  const lang = asLang(langIn);
  if (providerId) { await requireStaff(lang, [...STAFF]); if (isId(providerId)) await db().update(conversations).set({ staffUnread: false }).where(and(eq(conversations.providerId, providerId), eq(conversations.staffUnread, true))); }
  else { const me = await requireClient(lang); const p = await providerOf(me.organisation.id); if (p) await db().update(conversations).set({ clientUnread: false }).where(and(eq(conversations.providerId, p.id), eq(conversations.clientUnread, true))); }
  revalidatePath(providerId ? `/${lang}/staff` : `/${lang}/account`, 'layout');
}
