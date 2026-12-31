import 'server-only';
import { and, eq, gte, ilike, inArray, isNull, lt, ne, or } from 'drizzle-orm';
import { isDay, likeText, pick } from '@/components/Filters';
import { isCountry } from '@/content/countries';
import { enquiries, leadStage } from '@/db/schema';
import type { Asked } from './filters';
import { one } from './page';
import { addDays } from './providers';
import { salesKinds } from './roles';

export type Stage = (typeof leadStage.enumValues)[number];
export const openStages: Stage[] = ['new', 'contacted', 'interested', 'proposal'];
/** Sales enquiries only. One that was closed before anybody worked on it as a lead is left out. */
export function leadFilter(s: Asked, userId: string) {
  const f = { q: one(s.q).trim().slice(0, 80), stage: one(s.stage), owner: one(s.owner).slice(0, 60), country: one(s.country), from: isDay(one(s.from)), to: isDay(one(s.to)) }; const stage = pick(f.stage, leadStage.enumValues);
  const where = and(inArray(enquiries.kind, [...salesKinds]), or(ne(enquiries.stage, 'new'), ne(enquiries.status, 'closed')), stage && eq(enquiries.stage, stage),
    f.q ? or(...[enquiries.name, enquiries.email, enquiries.organisation, enquiries.phone, enquiries.message].map((c) => ilike(c, likeText(f.q)))) : undefined,
    f.owner === 'none' ? isNull(enquiries.ownerId) : f.owner ? eq(enquiries.ownerId, f.owner === 'me' ? userId : f.owner) : undefined, isCountry(f.country) ? eq(enquiries.country, f.country) : undefined,
    f.from ? gte(enquiries.createdAt, new Date(f.from)) : undefined, f.to ? lt(enquiries.createdAt, new Date(addDays(f.to, 1))) : undefined);
  return { f, stage, where };
}
