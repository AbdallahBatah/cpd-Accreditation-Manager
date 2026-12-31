'use server';

import { after } from 'next/server';
import { db } from '@/db';
import { enquiries } from '@/db/schema';
import { requireClient } from '@/lib/access';
import { audit } from '@/lib/audit';
import { words, type FormState } from '@/lib/form';
import { asLang } from '@/lib/i18n';
import { tellStaff } from '@/lib/mail';
import { providerOf, renewFrom, today } from '@/lib/providers';
import { tooMany } from '@/lib/throttle';

/** Asks the office to renew. It changes nothing in the accreditation itself. */
export async function askToRenew(langIn: string): Promise<FormState> {
  const lang = asLang(langIn); const say = words(lang);
  const me = await requireClient(lang);
  if (me.membership.role === 'reader') return { message: say('Your role is read-only. Ask the account owner.', 'صلاحيتك للاطلاع فقط. اطلب ذلك من صاحب الحساب.') };
  const p = await providerOf(me.organisation.id);
  if (!p || p.stage !== 'accredited' || !p.accreditedUntil || renewFrom(p.accreditedUntil) > today()) return { message: say('Renewal is not open yet.', 'لم يُفتح التجديد بعد.') };
  if (await tooMany(`renew:${p.id}`, 1, 24 * 60)) return { ok: true, message: say('We already have your request and will contact you.', 'طلبك موجود لدينا وسنتواصل معك.') };
  await db().transaction(async (tx) => {
    await tx.insert(enquiries).values({ language: lang, kind: 'renewal', ownerId: p.ownerId, name: me.user.name, email: me.user.email, organisation: p.name.slice(0, 160), message: say(`Request to renew accreditation ${p.number ?? ''}, valid until ${p.accreditedUntil}. Sent from the provider account.`, `طلب تجديد الاعتماد ${p.number ?? ''}، الساري حتى ${p.accreditedUntil}. أُرسل من حساب المزوّد.`) });
    await audit({ actorId: me.user.id, action: 'provider.renewal_asked', subjectId: p.id, detail: { name: p.name } }, tx);
  });
  after(() => tellStaff('staffEnquiry', ['sales', 'administration'], '/staff/enquiries'));
  return { ok: true, message: say('Request received. We will contact you with the next step.', 'استلمنا طلبك، وسنتواصل معك بالخطوة التالية.') };
}
