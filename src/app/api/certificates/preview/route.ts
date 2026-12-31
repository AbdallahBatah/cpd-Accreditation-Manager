import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { accreditationRecords, providers } from '@/db/schema';
import { isId } from '@/lib/applications';
import { pdfResponse, plain, providerAccess, sameSite } from '@/lib/certificate-access';
import { readExtras } from '@/lib/certificate-extras';
import { fromText, printable } from '@/lib/certificates';
import { mayUse } from '@/lib/designs';
import { asLang } from '@/lib/i18n';
import { today } from '@/lib/providers';
import { tooMany } from '@/lib/throttle';

/** Shows how a certificate will look, marked as a sample. Nothing is stored. */
export async function POST(req: Request) {
  if (!sameSite(req)) return plain(403, 'Not allowed');
  if (Number(req.headers.get('content-length')) > 1_100_000) return plain(413, 'Too large');
  const d = await req.formData(); const lang = asLang(new URL(req.url).searchParams.get('lang') ?? ''); const say = (en: string, ar: string) => (lang === 'ar' ? ar : en);
  const said = (k: string) => { const v = d.get(k); return typeof v === 'string' ? v.trim() : ''; };
  const id = said('recordId'); const [row] = isId(id) ? await db().select({ r: accreditationRecords, p: providers }).from(accreditationRecords).innerJoin(providers, eq(providers.id, accreditationRecords.providerId)).where(eq(accreditationRecords.id, id)) : [];
  const who = row && await providerAccess(row.p.id);
  if (!row || !who || (!who.staff && !['owner', 'editor'].includes(who.role))) return plain(404, say('Choose a course first, then press the preview button again.', 'اختر الدورة أولاً، ثم اضغط زر المعاينة مرة أخرى.'));
  if (await tooMany(`preview:${who.me.user.id}`, 120, 60)) return plain(429, say('Too many previews. Try again in an hour.', 'معاينات كثيرة. حاول بعد ساعة.'));
  const extras = await readExtras(d, row.p.id);
  if (extras && 'errors' in extras) return plain(400, `${say('Close this page and correct the form:', 'أغلق هذه الصفحة وصحّح النموذج:')}\n${[...new Set(Object.values(extras.errors).map((e) => e[lang]))].join('\n')}`);
  const template = said('template') || 'classic'; if (!(await mayUse(template, row.p.id, true))) return plain(400, say('Choose a design from the list.', 'اختر تصميماً من القائمة.'));
  const first = fromText(said('names').slice(0, 2000))[0]; const hours = Number(said('hours')); const date = /^\d{4}-\d{2}-\d{2}$/.test(said('completedOn')) && !Number.isNaN(Date.parse(said('completedOn'))) ? said('completedOn') : today();
  return pdfResponse([{ id, number: 'SAMPLE', batchId: id, providerId: row.p.id, recordId: id, learner: first && printable(first.name) && first.name.length <= 100 ? first.name : say('Name of the participant', 'اسم المتدرب'),
    hours: row.r.cpdHours && (hours > 0 && hours <= Number(row.r.cpdHours) ? String(hours) : row.r.cpdHours), title: row.r.title, provider: row.p.name, reference: row.r.reference, startedOn: /^\d{4}-\d{2}-\d{2}$/.test(said('startedOn')) && said('startedOn') <= date ? said('startedOn') : null, completedOn: date, days: /^\d{1,3}$/.test(said('days')) ? Number(said('days')) : null, issuedOn: today(),
    status: 'issued', statusReason: null, statusAt: null, replacedBy: null, paid: true, extras, template: template === 'classic' ? null : template, learnerEmail: null, emailWanted: false, emailedAt: null, createdAt: new Date() }], 'sample', true);
}
