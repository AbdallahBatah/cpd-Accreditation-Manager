import { and, count, eq, gt } from 'drizzle-orm';
import { after, NextResponse } from 'next/server';
import { z } from 'zod';
import { services } from '@/content/services';
import { db } from '@/db';
import { enquiries } from '@/db/schema';
import { tellStaff } from '@/lib/mail';
import { salesKinds } from '@/lib/roles';

const slugs = [...services.map((s) => s.slug), 'trainer-certification'];
const optional = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

const body = z.object({
  language: z.enum(['en', 'ar']),
  kind: z.enum(['quotation', 'question', 'renewal', 'record', 'complaint', 'appeal', 'privacy']),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().max(200).pipe(z.email()),
  organisation: optional(160),
  country: optional(80),
  services: z.array(z.string()).max(12).default([]).transform((v) => v.filter((s) => slugs.includes(s))),
  activityCount: z.number().int().min(1).max(5000).nullish(),
  message: z.string().trim().min(10).max(4000),
  referral: optional(20).transform((v) => v?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || null),
  website: z.string().max(200).optional(),
});

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid', fields: [...new Set(parsed.error.issues.map((i) => String(i.path[0])))] }, { status: 400 });
  }
  const { website, ...data } = parsed.data;
  // Hidden field: people never see it, form-filling bots do.
  if (website) return NextResponse.json({ ok: true });

  try {
    const hourAgo = new Date(Date.now() - 3_600_000);
    const [recent] = await db().select({ n: count() }).from(enquiries)
      .where(and(eq(enquiries.email, data.email), gt(enquiries.createdAt, hourAgo)));
    if (recent.n >= 5) return NextResponse.json({ error: 'limit' }, { status: 429 });
    await db().insert(enquiries).values(data);
    after(() => tellStaff('staffEnquiry', (salesKinds as readonly string[]).includes(data.kind) ? ['sales', 'administration'] : ['administration'], '/staff/enquiries'));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Could not save an enquiry:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  }
}
