import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { siteSettings } from '@/db/schema';
import { staffReady } from './auth';
import { mailReady } from './mail';
import { site } from './site';

/** closed: no client can sign in. invited: only people staff have invited. open: anyone can register, which needs email. */
export const accountModes = ['closed', 'invited', 'open'] as const;
export type AccountsMode = (typeof accountModes)[number];

/** What was chosen in the staff area, or else ACCOUNTS_OPEN. Read every time, so a change works at once everywhere. */
export async function accountsMode(): Promise<AccountsMode> {
  if (!staffReady()) return 'closed';
  const [row] = await db().select().from(siteSettings).where(eq(siteSettings.key, 'accounts'));
  const wanted = accountModes.find((m) => m === row?.value) ?? (site.accountsOpen ? 'open' : 'invited');
  return wanted === 'open' && !mailReady() ? 'invited' : wanted;
}
