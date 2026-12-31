'use server';

import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { providers } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { isId } from '@/lib/applications';
import { words, type FormState } from '@/lib/form';
import { asLang } from '@/lib/i18n';
import { saveProvider } from './records';
import { saveStatus } from './providers';

const details = ['name', 'nameAr', 'country', 'website', 'kind', 'contactName', 'email', 'phone', 'registrationNumber', 'address', 'notes', 'listed'] as const;
const state = ['stage', 'active', 'payment', 'accreditedOn', 'accreditedUntil', 'number'] as const;
/** Saves one piece of information. The rest is filled in from what is stored, so the same checks apply as in the full form. */
export async function saveOne(langIn: string, id: string, what: string, _: FormState, d: FormData): Promise<FormState> {
  const lang = asLang(langIn); await requireFull(lang); const [p] = isId(id) ? await db().select().from(providers).where(eq(providers.id, id)) : [];
  const inDetails = (details as readonly string[]).includes(what); if (!p || (!inDetails && !(state as readonly string[]).includes(what))) return { message: words(lang)('This provider was not found.', 'لم يُعثر على هذا المزوّد.') };
  const all = new FormData(); for (const k of inDetails ? details : state) { const v = k === what ? d.get(k) : k === 'listed' ? (p.listed ? 'on' : null) : k === 'active' ? (p.active ? 'yes' : 'no') : p[k]; if (typeof v === 'string') all.set(k, v); }
  return inDetails ? saveProvider(lang, id, null, all) : saveStatus(lang, id, null, all);
}
