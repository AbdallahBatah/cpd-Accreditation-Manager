'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { providerSignatures } from '@/db/schema';
import { audit } from '@/lib/audit';
import { providerAccess } from '@/lib/certificate-access';
import { words, type FormState } from '@/lib/form';
import { asLang } from '@/lib/i18n';

/** Takes a signature off the list. Certificates that already show it do not change. */
export async function removeSignature(langIn: string, id: string): Promise<FormState> {
  const lang = asLang(langIn); const gone = { message: words(lang)('This was not found. Refresh the page.', 'لم يُعثر على المطلوب. حدّث الصفحة.') };
  const [s] = /^[0-9a-f-]{36}$/.test(id) ? await db().select({ providerId: providerSignatures.providerId, name: providerSignatures.name }).from(providerSignatures).where(and(eq(providerSignatures.id, id), isNull(providerSignatures.removedAt))) : [];
  const who = s && await providerAccess(s.providerId);
  if (!who || (!who.staff && !['owner', 'editor'].includes(who.role))) return gone;
  await db().transaction(async (tx) => {
    await tx.update(providerSignatures).set({ removedAt: new Date() }).where(eq(providerSignatures.id, id));
    await audit({ actorId: who.me.user.id, action: 'signature.removed', subjectId: s.providerId, detail: { name: s.name } }, tx);
  });
  revalidatePath(`/${lang}`, 'layout');
  return { ok: true };
}
