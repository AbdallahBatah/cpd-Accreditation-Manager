import { eq } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { removeProvider } from '@/actions/records';
import { ActionForm } from '@/components/ActionForm';
import { ProviderForm } from '@/components/RecordForms';
import { db } from '@/db';
import { providers } from '@/db/schema';
import { requireFull } from '@/lib/access';
import { isId } from '@/lib/applications';
import { words } from '@/lib/form';
import { read, type PageParams } from '@/lib/page';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/providers');
export default async function Page({ params }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const { id } = await params; const say = words(lang);
  await requireFull(lang);
  const [p] = isId(id) ? await db().select().from(providers).where(eq(providers.id, id)) : [];
  if (!p) notFound();
  return (
    <section className="band sheet"><div className="wrap">
      <p><Link href={`/${lang}/staff/providers`}>{say('All providers', 'كل المزوّدين')}</Link></p>
      <h1 className="acct-title"><bdi>{p.name}</bdi></h1>
      <div className="narrow-form"><ProviderForm lang={lang} provider={p} />
        <details className="sure"><summary>{say('Delete this provider', 'حذف هذا المزوّد')}</summary><p>{say('This cannot be undone.', 'لا يمكن التراجع عن الحذف.')}</p><ActionForm compact action={removeProvider.bind(null, lang, id)} submit={say('Delete', 'حذف')} busy="…" /></details></div>
    </div></section>
  );
}
