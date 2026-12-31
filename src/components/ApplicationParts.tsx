import type { ApplicationForm } from '@/content/application-forms';
import { serviceBySlug } from '@/content/services';
import type { Activity, EvidenceFile, Status } from '@/lib/applications';
import { statusText } from '@/lib/applications';
import { fileSize } from '@/lib/file-types';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { stamp } from '@/lib/stamp';
import { Rows } from './ui';

export const categoryName = (slug: string, lang: Lang) => serviceBySlug(slug)?.name[lang] ?? slug;
export const StatusTag = ({ status, lang }: { status: Status; lang: Lang }) => <span className={`status ${status === 'needs_items' ? '' : 'plainly'}`}>{statusText[status].name[lang]}</span>;

/** Where the application is on its way. It ends at "complete" because assessment is not part of the platform yet. */
export function Track({ status, lang }: { status: Status; lang: Lang }) {
  const say = words(lang);
  if (status === 'cancelled') return null;
  const steps = [say('Activities', 'الأنشطة'), say('Quotation', 'عرض السعر'), say('Send', 'الإرسال'), say('Check for missing items', 'فحص النواقص'), say('Ready for assessment', 'جاهز للتقييم')];
  const now = { draft: 0, awaiting_quote: 1, ready: 2, submitted: 3, needs_items: 3, complete: 4 }[status];
  return <ol className="track" aria-label={say('Progress', 'مراحل الطلب')}>{steps.map((s, i) => <li key={s} className={i < now ? 'past' : i === now ? 'now' : undefined} aria-current={i === now ? 'step' : undefined}>{s}{i < now && <span className="sr"> {say('(done)', '(تم)')}</span>}</li>)}</ol>;
}

export function Meter({ done, total, lang }: { done: number; total: number; lang: Lang }) {
  return <div className="part-meter"><div className="meter" aria-hidden="true"><span style={{ width: `${(done / total) * 100}%` }} /></div><p className="muted">{words(lang)(`${done} of ${total} parts done`, `اكتمل ${done} من ${total}`)}</p></div>;
}

export function FileLine({ file, lang }: { file: EvidenceFile; lang: Lang }) {
  const say = words(lang);
  return (
    <span>
      {file.scan === 'clean' ? <a href={`/api/evidence/${file.id}`}><bdi>{file.name}</bdi></a> : <b><bdi>{file.name}</bdi></b>}
      <span className="muted"> {fileSize(file.size, lang)}{say(", ", "، ")}{stamp(file.createdAt, lang)}</span>
      {file.scan === 'pending' && <span className="muted">{say('. Waiting for the safety check', '، بانتظار فحص السلامة')}</span>}
      {file.scan === 'infected' && <b className="err">{say(' Blocked: may be harmful', ' مُنع: قد يكون ضاراً')}</b>}
    </span>
  );
}

/** Everything the client gave for one activity, for reading only. */
export function ActivityAnswers({ activity, form, files, lang }: { activity: Activity; form: ApplicationForm; files: EvidenceFile[]; lang: Lang }) {
  const say = words(lang);
  const missing = <b className="err">{say('Missing', 'ناقص')}</b>;
  return (
    <>
      <Rows rows={form.questions.map((q) => {
        const v = activity.answers[q.key]?.trim();
        return [q.label[lang], <span key={q.key} dir="auto" style={{ whiteSpace: 'pre-wrap' }}>{v ? q.options?.find((o) => o.value === v)?.label[lang] ?? v : q.optional ? say('Not given', 'غير مذكور') : missing}</span>];
      })} />
      <h3 className="mid" style={{ margin: '2.4rem 0 1rem' }}>{say('Evidence', 'الأدلة')}</h3>
      <Rows rows={form.evidence.map((e) => {
        const mine = files.filter((f) => f.activityId === activity.id && f.item === e.key && !f.removedAt);
        const reason = activity.reasons[e.key];
        return [e.label[lang], <div key={e.key}>{mine.map((f) => <p key={f.id}><FileLine file={f} lang={lang} /></p>)}{reason && <p><b>{say('No file, because:', 'لا يوجد ملف، والسبب:')}</b> <span dir="auto" style={{ whiteSpace: 'pre-wrap' }}>{reason}</span></p>}{!mine.length && !reason && missing}</div>];
      })} />
    </>
  );
}
