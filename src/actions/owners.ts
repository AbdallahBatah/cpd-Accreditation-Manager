'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { providers } from '@/db/schema';
import { requireFull, requireStaff } from '@/lib/access';
import { audit } from '@/lib/audit';
import { field, words, type FormState } from '@/lib/form';
import { asLang } from '@/lib/i18n';
import { staffList } from '@/lib/owners';

const find = async (id: string) => (/^[0-9a-f-]{36}$/.test(id) ? (await db().select().from(providers).where(eq(providers.id, id)))[0] : undefined);

/** Who looks after a company. This gives nobody a new permission. */
export async function setOwner(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireStaff(lang, ['administration']); const p = await find(id); const wanted = field(d, 'owner', 60) || null;
  const who = wanted ? (await staffList()).find((s) => s.id === wanted && (s.able || s.id === p?.ownerId)) : null;
  if (!p || (wanted && !who)) return { message: say('Choose someone from the list.', 'اختر موظفاً من القائمة.') };
  await db().transaction(async (tx) => {
    await tx.update(providers).set({ ownerId: wanted }).where(eq(providers.id, id));
    if (p.ownerId !== wanted) await audit({ actorId: me.user.id, action: 'provider.owner', subjectId: id, detail: { name: p.name, to: who?.name ?? 'nobody' } }, tx);
  });
  revalidatePath(`/${lang}/staff`, 'layout');
  return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}

/** Which company sent this one to us. */
export async function setReferrer(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireFull(lang); const p = await find(id); const by = field(d, 'referredBy', 40); const from = by ? await find(by) : null;
  if (!p || (by && !from)) return { message: say('Choose a company from the list.', 'اختر شركة من القائمة.') };
  if (from && (from.id === p.id || from.referredBy === p.id)) return { message: say('Two companies cannot refer each other.', 'لا يمكن أن تُحيل كل شركة الأخرى.') };
  await db().transaction(async (tx) => {
    await tx.update(providers).set({ referredBy: from?.id ?? null, ...(p.referredBy !== (from?.id ?? null) ? { referralRewardedAt: null } : {}) }).where(eq(providers.id, id));
    await audit({ actorId: me.user.id, action: 'provider.referrer', subjectId: id, detail: { name: p.name, from: from?.name ?? 'nobody' } }, tx);
  });
  revalidatePath(`/${lang}/staff`, 'layout');
  return { ok: true, message: say('Saved.', 'تم الحفظ.') };
}

/** Ticks off that the referring company has had its discount. The discount itself is entered with the invoice. */
export async function markRewarded(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn);
  const me = await requireFull(lang); const p = await find(id); const on = field(d, 'do') === 'yes';
  if (!p?.referredBy) return null;
  await db().transaction(async (tx) => {
    await tx.update(providers).set({ referralRewardedAt: on ? new Date() : null }).where(eq(providers.id, id));
    await audit({ actorId: me.user.id, action: 'provider.referral_rewarded', subjectId: p.referredBy!, detail: { for: p.name, given: on } }, tx);
  });
  revalidatePath(`/${lang}/staff`, 'layout');
  return { ok: true };
}
