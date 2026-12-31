import 'server-only';
import { and, eq, ilike, or } from 'drizzle-orm';
import { likeText, pick } from '@/components/Filters';
import { courseRequests, courseRequestState, providers } from '@/db/schema';
import { isId } from './applications';
import { waitingForStaff } from './course-requests';
import type { Asked } from './filters';
import { one } from './page';

export function requestFilter(s: Asked) {
  const f = { q: one(s.q).trim().slice(0, 80), state: one(s.state), provider: isId(one(s.provider)) ? one(s.provider) : '' }; const state = pick(f.state, courseRequestState.enumValues);
  return { f, where: and(f.q ? or(ilike(courseRequests.title, likeText(f.q)), ilike(providers.name, likeText(f.q)), ilike(providers.nameAr, likeText(f.q))) : undefined, state ? eq(courseRequests.state, state) : f.state === 'waiting' ? waitingForStaff : undefined, f.provider ? eq(courseRequests.providerId, f.provider) : undefined) };
}
