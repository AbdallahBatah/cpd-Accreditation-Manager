import { checkItem } from '@/actions/resources';
import { words } from '@/lib/form';
import type { Lang } from '@/lib/i18n';
import { itemText, type Item } from '@/lib/resources';
import { stamp } from '@/lib/stamp';
import { ActionForm, Field } from './ActionForm';
import { day } from './RecordResult';
import { nameOf } from './ResourceParts';

export type ItemRow = { i: Item; name: string; title: string; titleAr: string | null; file: string | null };
export function ItemTable({ lang, rows, titled }: { lang: Lang; rows: ItemRow[]; titled?: boolean }) {
  const say = words(lang);
  return <div className="scroll" tabIndex={0} role="region" aria-label={say('Companies', 'الشركات')}><table><thead><tr>{titled && <th>{say('Document', 'المستند')}</th>}<th>{say('Company', 'الشركة')}</th><th>{say('Status', 'الحالة')}</th><th>{say('Dates', 'التواريخ')}</th><th>{say('Returned file', 'الملف المُعاد')}</th></tr></thead><tbody>{rows.map(({ i, name, file, ...r }) => <tr key={i.id}>{titled && <td><bdi>{nameOf(r, lang)}</bdi></td>}<td><bdi>{name}</bdi></td><td><span className={`status ${i.state === 'accepted' ? 'active' : i.state === 'returned' ? 'suspended' : 'plainly'}`}>{itemText[i.state][lang]}</span>{i.note && <p className="muted" dir="auto">{i.note}</p>}</td>
    <td>{say('Sent ', 'أُرسل ')}{stamp(i.sentAt, lang)}{i.dueOn && <><br />{say('Due ', 'مطلوب قبل ')}{day(i.dueOn, lang)}</>}{i.returnedAt && <><br />{say('Returned ', 'أُعيد ')}{stamp(i.returnedAt, lang)}</>}</td>
    <td>{i.fileId && <a href={`/api/provider-files/${i.fileId}`}><bdi>{file}</bdi></a>}{i.state === 'returned' && <><ActionForm compact lang={lang} action={checkItem.bind(null, lang, i.id)} submit={say('Accept', 'قبول')} busy="…" className="btn line"><input type="hidden" name="do" value="accept" /></ActionForm><details className="sure"><summary>{say('Ask for a correction', 'طلب تصحيح')}</summary><ActionForm compact lang={lang} action={checkItem.bind(null, lang, i.id)} submit={say('Send back', 'إعادة إلى المزوّد')} busy="…" className="btn line"><Field id={`n-${i.id}`} name="note" label={say('What needs correcting', 'المطلوب تصحيحه')} maxLength={1000} dir="auto" autoComplete="off" /></ActionForm></details></>}</td></tr>)}</tbody></table></div>;
}
