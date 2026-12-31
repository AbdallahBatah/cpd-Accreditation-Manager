import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { emailTokens } from '@/db/schema';

type Purpose = (typeof emailTokens.$inferSelect)['purpose'];
type Tx = Pick<ReturnType<typeof db>, 'insert' | 'update' | 'select'>;

export const lifeHours: Record<Purpose, number> = { confirm_email: 24, reset_password: 1, staff_invite: 72, client_invite: 168 };
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const usable = (token: string, purpose: Purpose) =>
  and(eq(emailTokens.tokenHash, hash(token)), eq(emailTokens.purpose, purpose), isNull(emailTokens.usedAt), gt(emailTokens.expiresAt, new Date()));

/** Makes a one-use link code. Any earlier code for the same purpose stops working. */
export async function issueToken(userId: string, purpose: Purpose, tx: Tx = db(), hours = lifeHours[purpose]) {
  await cancelTokens(userId, purpose, tx);
  const token = randomBytes(32).toString('base64url');
  await tx.insert(emailTokens).values({ userId, purpose, tokenHash: hash(token), expiresAt: new Date(Date.now() + hours * 3_600_000) });
  return token;
}

export async function cancelTokens(userId: string, purpose: Purpose, tx: Tx = db()) {
  await tx.update(emailTokens).set({ usedAt: new Date() }).where(and(eq(emailTokens.userId, userId), eq(emailTokens.purpose, purpose), isNull(emailTokens.usedAt)));
}

export async function tokenWorks(token: string, purpose: Purpose) {
  return (await db().select({ id: emailTokens.id }).from(emailTokens).where(usable(token, purpose))).length === 1;
}

/** Uses the code up. Two clicks at the same moment cannot both succeed. */
export async function useToken(token: string, purpose: Purpose, tx: Tx = db()) {
  const [row] = await tx.update(emailTokens).set({ usedAt: new Date() }).where(usable(token, purpose)).returning({ userId: emailTokens.userId });
  return row?.userId ?? null;
}
