import 'server-only';
import { and, eq, gt, ilike, isNotNull, isNull, lt, or } from 'drizzle-orm';
import { likeText, pick } from '@/components/Filters';
import { tasks } from '@/db/schema';
import type { Asked } from './filters';
import { one } from './page';
import { today } from './providers';

export const taskStates = ['open', 'late', 'today', 'coming', 'done'] as const;
/** People see their own tasks and those they gave to others. Administration sees everyone's. */
export const seesAll = (me: { roles: string[] }) => me.roles.includes('administration');
export function taskFilter(s: Asked, me: { user: { id: string }; roles: string[] }) {
  const all = seesAll(me); const f = { q: one(s.q).trim().slice(0, 80), who: one(s.who).slice(0, 60) || 'me', state: one(s.state) || 'open' }; const state = pick(f.state, taskStates) ?? 'open'; const now = today(), id = me.user.id;
  const mine = or(eq(tasks.assigneeId, id), eq(tasks.createdBy, id));
  const where = and(all ? undefined : mine, f.q ? ilike(tasks.title, likeText(f.q)) : undefined,
    f.who === 'me' ? eq(tasks.assigneeId, id) : f.who === 'given' ? and(eq(tasks.createdBy, id), or(isNull(tasks.assigneeId), lt(tasks.assigneeId, id), gt(tasks.assigneeId, id))) : f.who === 'none' ? isNull(tasks.assigneeId) : f.who === 'all' ? undefined : eq(tasks.assigneeId, f.who),
    state === 'done' ? isNotNull(tasks.doneAt) : isNull(tasks.doneAt), state === 'late' ? lt(tasks.dueOn, now) : state === 'today' ? eq(tasks.dueOn, now) : state === 'coming' ? gt(tasks.dueOn, now) : undefined);
  return { f, state, all, where, now };
}
