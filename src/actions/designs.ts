'use server';

import { and, count, eq, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db';
import { designs, providers } from '@/db/schema';
import { requireClient, requireFull } from '@/lib/access';
import { audit } from '@/lib/audit';
import { DESIGN_LIMIT, designProblem } from '@/lib/design';
import { field, words, type FormState } from '@/lib/form';
import { asLang } from '@/lib/i18n';
import { providerOf } from '@/lib/providers';

const isId = (v: string) => /^[0-9a-f-]{36}$/.test(v);

/** Staff designs can be used at once. A provider's own design waits until the staff approve it. */
export async function uploadDesign(langIn: string, as: 'staff' | 'client', _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang); let actor: string, providerId: string | null = null;
  if (as === 'staff') { actor = (await requireFull(lang)).user.id; const id = field(d, 'providerId', 36); if (isId(id)) { const [p] = await db().select({ id: providers.id }).from(providers).where(eq(providers.id, id)); providerId = p?.id ?? null; } }
  else {
    const me = await requireClient(lang); actor = me.user.id; const p = await providerOf(me.organisation.id);
    if (!p || !['owner', 'editor'].includes(me.membership.role)) return { message: say('Your role does not allow this. Ask the account owner.', 'صلاحيتك لا تسمح بذلك. اطلبه من صاحب الحساب.') };
    providerId = p.id; const [n] = await db().select({ n: count() }).from(designs).where(and(eq(designs.providerId, p.id), ne(designs.state, 'off')));
    if (n.n >= 10) return { message: say('You can keep up to 10 designs. Remove one first.', 'يمكنك حفظ 10 تصاميم. أزل واحداً أولاً.') };
  }
  const name = field(d, 'name', 60), file = d.get('file'); const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = say('Enter a name.', 'أدخل الاسم.');
  if (!(file instanceof File) || !file.size) errors.file = say('Choose an HTML file.', 'اختر ملف HTML.'); else if (file.size > DESIGN_LIMIT) errors.file = say('The file is larger than 600 KB. Use smaller pictures.', 'حجم الملف أكبر من 600 ك.ب. استخدم صوراً أصغر.');
  if (Object.keys(errors).length) return { errors };
  const html = Buffer.from(await (file as File).arrayBuffer()).toString('utf8').replace(/^\uFEFF/, '').replace(/\0/g, ''); const wrong = designProblem(html);
  if (wrong) return { errors: { file: wrong[lang] } };
  await db().transaction(async (tx) => {
    const [row] = await tx.insert(designs).values({ name, html, providerId, addedBy: actor, state: as === 'staff' ? 'approved' : 'waiting' }).returning();
    await audit({ actorId: actor, action: 'design.added', subjectId: row.id, detail: { name } }, tx);
  });
  revalidatePath(`/${lang}`, 'layout');
  return { ok: true, message: as === 'staff' ? say('Added. It can be chosen when issuing certificates.', 'تمت الإضافة، ويمكن اختياره عند إصدار الشهادات.') : say('Received. You can choose it once we have approved it.', 'استلمنا التصميم، ويمكنك اختياره بعد أن نوافق عليه.') };
}

export async function decideDesign(langIn: string, id: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); const me = await requireFull(lang); const state = d.get('do') === 'approve' ? 'approved' as const : 'off' as const;
  if (!isId(id)) return null;
  await db().transaction(async (tx) => { const [x] = await tx.update(designs).set({ state }).where(eq(designs.id, id)).returning(); if (x) await audit({ actorId: me.user.id, action: 'design.decided', subjectId: id, detail: { name: x.name, state } }, tx); });
  revalidatePath(`/${lang}`, 'layout');
  return { ok: true };
}
export async function removeOwnDesign(langIn: string, id: string): Promise<FormState> {
  const lang = asLang(langIn); const me = await requireClient(lang); const p = await providerOf(me.organisation.id);
  if (!p || !isId(id) || !['owner', 'editor'].includes(me.membership.role)) return null;
  await db().update(designs).set({ state: 'off' }).where(and(eq(designs.id, id), eq(designs.providerId, p.id)));
  revalidatePath(`/${lang}`, 'layout');
  return { ok: true };
}
