import 'server-only';
import { asc, count, eq, isNotNull, isNull, ne, and } from 'drizzle-orm';
import { db } from '@/db';
import { enquiries, providers, staffMembers, tasks, users } from '@/db/schema';

/** Staff who can look after a company or an enquiry. A system manager alone sees no client work, so is not one of them. */
export async function staffList() {
  const rows = await db().select({ id: users.id, name: users.name, off: users.disabledAt, roles: staffMembers.roles }).from(staffMembers).innerJoin(users, eq(users.id, staffMembers.userId)).orderBy(asc(users.name));
  return rows.map((r) => ({ id: r.id, name: r.name, able: !r.off && r.roles.some((x) => x !== 'system') }));
}
type Staff = Awaited<ReturnType<typeof staffList>>;
/** Choices for a form. Whoever has it now stays in the list, so saving something else does not take it away. */
export const ownerChoices = (list: Staff, now?: string | null): [string, string][] => list.filter((s) => s.able || s.id === now).map((s) => [s.id, s.name]);

/** How many companies and unfinished enquiries each person looks after. */
export async function workCounts() {
  const [companies, messages, jobs] = await Promise.all([
    db().select({ id: providers.ownerId, n: count() }).from(providers).where(isNotNull(providers.ownerId)).groupBy(providers.ownerId),
    db().select({ id: enquiries.ownerId, n: count() }).from(enquiries).where(and(isNotNull(enquiries.ownerId), ne(enquiries.status, 'closed'))).groupBy(enquiries.ownerId),
    db().select({ id: tasks.assigneeId, n: count() }).from(tasks).where(and(isNotNull(tasks.assigneeId), isNull(tasks.doneAt))).groupBy(tasks.assigneeId),
  ]);
  return (id: string) => ({ companies: companies.find((c) => c.id === id)?.n ?? 0, enquiries: messages.find((c) => c.id === id)?.n ?? 0, tasks: jobs.find((c) => c.id === id)?.n ?? 0 });
}
