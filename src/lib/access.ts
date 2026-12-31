import 'server-only';
import { and, eq, isNull } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { db } from '@/db';
import { memberships, organisations, staffMembers, staffRole, users } from '@/db/schema';
import { audit } from './audit';
import { accountsMode } from './accounts';
import { auth, staffReady } from './auth';
import type { Lang } from './i18n';
import { isFull } from './roles';

export type StaffRole = (typeof staffRole.enumValues)[number];
const STAFF_SESSION_HOURS = 12;

/** The signed-in person, read fresh from the database on every request so that a disabled account stops working at once. */
export const current = cache(async () => {
  if (!staffReady()) return null;
  // cookies() already includes a session renewed earlier in this same request; the raw header does not.
  const s = await auth().api.getSession({ headers: new Headers({ cookie: (await cookies()).toString() }) });
  if (!s) return null;
  const [user] = await db().select().from(users).where(eq(users.id, s.user.id));
  if (!user || user.disabledAt || !user.emailVerified) return null;
  if (user.kind === 'client' && (await accountsMode()) === 'closed') return null;
  if (user.kind === 'staff' && Date.now() - new Date(s.session.createdAt).getTime() > STAFF_SESSION_HOURS * 3_600_000) return null;
  return { user, session: s.session };
});

/** A client and the one organisation they belong to. The organisation always comes from here, never from the browser. */
export async function requireClient(lang: Lang) {
  const me = await current();
  if (!me) redirect(`/${lang}/account/sign-in`);
  if (me.user.kind === 'staff') redirect(`/${lang}/staff`);
  const [m] = await db().select({ membership: memberships, organisation: organisations }).from(memberships)
    .innerJoin(organisations, eq(organisations.id, memberships.organisationId))
    .where(and(eq(memberships.userId, me.user.id), isNull(memberships.revokedAt)))
    .orderBy(memberships.createdAt).limit(1);
  if (!m) redirect(`/${lang}/account/no-access`);
  return { ...me, ...m };
}

/** Staff who have signed in with both steps. With `need`, one of those roles as well. */
export async function requireStaff(lang: Lang, need?: StaffRole[]) {
  const me = await current();
  if (!me) redirect(`/${lang}/staff/sign-in`);
  if (me.user.kind !== 'staff') {
    await audit({ actorId: me.user.id, action: 'access.refused', detail: { area: 'staff' } });
    redirect(`/${lang}/account`);
  }
  if (!me.user.twoFactorEnabled) redirect(`/${lang}/staff/set-up`);
  const [row] = await db().select().from(staffMembers).where(eq(staffMembers.userId, me.user.id));
  const roles = row?.roles ?? [];
  if (need && !need.some((r) => roles.includes(r))) {
    await audit({ actorId: me.user.id, action: 'access.refused', detail: { needed: need } });
    redirect(`/${lang}/staff/no-access`);
  }
  return { ...me, roles, full: isFull(roles) };
}

/** Only for accounts with every role. */
export async function requireFull(lang: Lang) {
  const me = await requireStaff(lang);
  if (!me.full) {
    await audit({ actorId: me.user.id, action: 'access.refused', detail: { needed: 'full access' } });
    redirect(`/${lang}/staff/no-access`);
  }
  return me;
}
