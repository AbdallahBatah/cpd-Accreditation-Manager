import { and, eq } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MoneyFile } from '@/components/Money';
import { CompanyHead } from '@/components/ProviderParts';
import { countryName, isCountry } from '@/content/countries';
import { db } from '@/db';
import { providerFiles, providers } from '@/db/schema';
import { requireStaff } from '@/lib/access';
import { isId } from '@/lib/applications';
import { words } from '@/lib/form';
import { moneyOf } from '@/lib/money';
import { read, type PageParams } from '@/lib/page';
import { staffTitle } from '@/lib/staff-pages';

export const generateMetadata = staffTitle('/finance');
/** The money side of one company, for an accountant who does not open the rest of its file. */
export default async function Page({ params }: PageParams<{ id: string }>) {
  const { lang } = await read(params); const { id } = await params; const say = words(lang);
  const { full } = await requireStaff(lang, ['finance']);
  const [p] = isId(id) ? await db().select().from(providers).where(eq(providers.id, id)) : [];
  if (!p) notFound();
  const [logo] = full ? await db().select({ id: providerFiles.id }).from(providerFiles).where(and(eq(providerFiles.providerId, id), eq(providerFiles.kind, 'logo'), eq(providerFiles.approved, true))) : [];
  return (
    <section className="band sheet"><div className="wrap">
      <p className="quiet-actions"><Link href={`/${lang}/staff/finance`}>{say('All companies', 'كل الشركات')}</Link>{full && <Link href={`/${lang}/staff/providers/${id}`}>{say('Full company file', 'ملف الشركة الكامل')}</Link>}</p>
      <CompanyHead p={p} lang={lang} logo={logo?.id} title={isCountry(p.country) ? countryName(p.country, lang) : p.country} />
      <MoneyFile lang={lang} provider={p} data={await moneyOf(id)} />
    </div></section>
  );
}
