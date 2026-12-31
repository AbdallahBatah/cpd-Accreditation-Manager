import { inArray } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { saveTexts } from '@/actions/content';
import { ActionForm, AreaField, Tick } from '@/components/ActionForm';
import { db } from '@/db';
import { siteTexts } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { originals, pageTexts } from '@/lib/content';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { staffTitle } from '@/lib/staff-pages';

const rows = (v: string) => Math.min(8, Math.max(1, Math.ceil(v.length / 52)));

export const generateMetadata = staffTitle('/content');
export default async function Page({ params }: PageParams<{ page: string }>) {
  const { lang } = await read(params); const say = words(lang); const { page: id } = await params;
  await requireStaff(lang, ['administration', 'system']);
  const page = pageTexts.find((p) => p.id === id);
  if (!page) notFound();
  const seen = Date.now();
  const stored = new Map((await db().select().from(siteTexts).where(inArray(siteTexts.key, page.keys))).map((t) => [t.key, t]));
  const legal = id === 'terms' || id === 'privacy';
  return (
    <section className="band sheet"><div className="wrap">
      <p><Link href={`/${lang}/staff/content`}>{say('All content', 'كل المحتوى')}</Link></p>
      <h1 className="acct-title">{page.label[lang]}</h1>
      <p style={{ marginBottom: '1.6rem' }}>{page.path !== undefined && <Link href={`/${lang}${page.path}`} target="_blank">{say('Open this page', 'فتح هذه الصفحة')}</Link>} {say('A text that appears in several places changes in all of them.', 'النص المتكرر في أكثر من مكان يتغير فيها كلها.')}</p>
      {legal && <p className="notice bad">{say('This is legal wording. Have it checked before you change it. New clients accept the wording shown on the day they open their account.', 'هذا نص قانوني، فاطلب مراجعته قبل تغييره. يوافق العميل الجديد على الصياغة الظاهرة يوم فتح حسابه.')}</p>}
      <ActionForm action={saveTexts.bind(null, lang, id)} submit={say('Save changes', 'حفظ التغييرات')} busy={say('Saving', 'جارٍ الحفظ')}>
        <input type="hidden" name="seen" value={seen} />
        {page.keys.map((key, i) => { const own = stored.get(key); const t = own ?? originals.get(key)!; return (
          <div className="text-row" id={`t-${key}`} key={key}>
            <p className="muted">{i + 1}{own && <> <b>{say('Changed', 'معدّل')}</b></>}</p>
            <div className="pair">
              <AreaField key={`en${t.en}`} name={`en:${key}`} label="English" defaultValue={t.en} rows={rows(t.en)} dir="ltr" lang="en" maxLength={4000} />
              <AreaField key={`ar${t.ar}`} name={`ar:${key}`} label="العربية" defaultValue={t.ar} rows={rows(t.ar)} dir="rtl" lang="ar" maxLength={4000} />
            </div>
            {own && <Tick name={`reset:${key}`}>{say('Go back to the original: ', 'العودة إلى الأصل: ')}<bdi>{originals.get(key)![lang].slice(0, 160)}</bdi></Tick>}
          </div>); })}
      </ActionForm>
    </div></section>
  );
}
