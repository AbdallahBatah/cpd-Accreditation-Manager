import Image from 'next/image';
import Link from 'next/link';
import { HeaderNav, LangSwitch } from '@/components/HeaderNav';
import { checkLinks, footerNav, menu, processLinks } from '@/content/nav';
import { groups, services } from '@/content/services';
import { accountsMode } from '@/lib/accounts';
import { entries } from '@/lib/content';
import { kickDaily } from '@/lib/jobs';
import { read } from '@/lib/page';
import { site } from '@/lib/site';

// Staff can change the wording at any time, so nothing here is made ahead at build time.
export const dynamic = 'force-dynamic';

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang, ar, L } = await read(params); kickDaily();
  const categories = services.map(({ slug, name, group }) => ({ slug, name, group: groups[group] }));
  const extra = entries('page').filter((e) => e.inFooter);
  const accounts = (await accountsMode().catch(() => 'closed')) !== 'closed';
  return (
    <>
        <div className="topline">
          <div className="wrap">
            <span className="fact">{L({ en: 'Private CPD accreditation from the United Kingdom', ar: 'اعتماد خاص للتطوير المهني المستمر من المملكة المتحدة' })}</span>
            <nav aria-label={L({ en: 'Quick links', ar: 'روابط سريعة' })}>
              <Link href={`/${lang}/verify`}>{L({ en: 'Verify', ar: 'التحقق من اعتماد' })}</Link>
              <Link href={`/${lang}/providers`}>{L({ en: 'Provider directory', ar: 'دليل المزوّدين' })}</Link>
              {accounts && <Link href={`/${lang}/account`}>{L({ en: 'My account', ar: 'حسابي' })}</Link>}
              <LangSwitch lang={lang} />
            </nav>
          </div>
        </div>
        <header className="masthead">
          <div className="wrap">
            <Link className="brand" href={`/${lang}`}>
              <Image src="/brand/seal-192.png" width={60} height={60} alt="" priority />
              <span lang="en" dir="ltr">International<br />CPD</span>
            </Link>
            <HeaderNav {...{ lang, categories, menu, processLinks, checkLinks }} />
          </div>
        </header>
        <main id="main">{children}</main>
        <footer>
          <div className="wrap">
            <div className="cols">
              <div>
                <Image className="seal" src="/brand/seal-192.png" width={104} height={104} alt="International CPD" />
                <p>{L({
                  en: 'We review educational design, delivery and assessment quality. Someone independent of that review makes the decision.',
                  ar: 'نقيّم التصميم التعليمي وترتيبات التنفيذ وجودة التقييم، ثم يصدر القرار عن شخص مستقل عن التقييم.',
                })}</p>
              </div>
              {footerNav.map((c) => (
                <div key={c.title.en}>
                  <h2>{c.title[lang]}</h2>
                  <ul>{c.items.map((i) => <li key={i.label.en}><Link href={`/${lang}${i.href}`}>{i.label[lang]}</Link></li>)}</ul>
                </div>
              ))}
            </div>
            {extra.length > 0 && <ul className="more">{extra.map((e) => <li key={e.id}><Link href={`/${lang}/info/${e.slug}`}>{ar ? e.titleAr : e.titleEn}</Link></li>)}</ul>}
            <div className="legal">
              <p>{ar
                ? <><bdi>{site.legalName}</bdi>، شركة مسجلة في إنجلترا وويلز برقم <bdi>{site.companyNumber}</bdi>.</>
                : <>{site.legalName} is registered in England and Wales, company number {site.companyNumber}.</>}
                {site.registeredOffice && <> {L({ en: 'Registered office:', ar: 'المكتب المسجل:' })} <bdi>{site.registeredOffice}</bdi></>}</p>
              <p style={{ marginTop: '.5rem' }}>{L({
                  en: 'Our accreditation is private and voluntary. It is not recognition by the UK government, Ofqual, UKAS or a professional regulator.',
                  ar: 'اعتمادنا خاص وطوعي، وليس اعترافاً من الحكومة البريطانية أو Ofqual أو UKAS أو أي جهة تنظيمية مهنية.',
                })}</p>
            </div>
          </div>
        </footer>
    </>
  );
}
