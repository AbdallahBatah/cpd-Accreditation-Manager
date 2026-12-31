import 'server-only';
import { db } from '@/db';
import { auditEvents } from '@/db/schema';

export type Audit = { actorId?: string | null; action: string; subjectId?: string | null; detail?: Record<string, unknown> };
type Writer = Pick<ReturnType<typeof db>, 'insert'>;

/** Never put passwords, links or codes in `detail`. */
export async function audit(event: Audit, tx: Writer = db()) {
  await tx.insert(auditEvents).values(event);
}
