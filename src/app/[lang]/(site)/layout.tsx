import Image from 'next/image';
import Link from 'next/link';
import { HeaderNav, LangSwitch } from '@/components/HeaderNav';
import { footerNav } from '@/content/nav';
import { groups, services, type Service } from '@/content/services';
import { asLang } from '@/lib/i18n';
import { site } from '@/lib/site';

const menuGroups = (Object.keys(groups) as Service['group'][]).map((g) => ({ title: groups[g], items: services.filter((s) => s.group === g).map(({ slug, name }) => ({ slug, name })) }));

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const lang = asLang((await params).lang);
  const ar = lang === 'ar';
  return (
    <>
        <div className="topline">
          <div className="wrap">
            <span className="fact">{ar ? 'اعتماد خاص للتطوير المهني المستمر من المملكة المتحدة' : 'Private CPD accreditation from the United Kingdom'}</span>
            <nav aria-label={ar ? 'روابط سريعة' : 'Quick links'}>
              <Link href={`/${lang}/verify`}>{ar ? 'التحقق من اعتماد' : 'Verify'}</Link>
              <Link href={`/${lang}/providers`}>{ar ? 'دليل المزوّدين' : 'Provider directory'}</Link>
              {site.accountsOpen && <Link href={`/${lang}/account`}>{ar ? 'حسابي' : 'My account'}</Link>}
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
            <HeaderNav lang={lang} groups={menuGroups} />
          </div>
        </header>
        <main id="main">{children}</main>
        <footer>
          <div className="wrap">
            <div className="cols">
              <div>
                <Image className="seal" src="/brand/seal-192.png" width={104} height={104} alt="International CPD" />
                <p>{ar
                  ? 'نقيّم التصميم التعليمي وترتيبات التنفيذ وجودة التقييم، ثم يصدر القرار عن شخص مستقل عن التقييم.'
                  : 'We review educational design, delivery and assessment quality. Someone independent of that review makes the decision.'}</p>
              </div>
              {footerNav.map((c) => (
                <div key={c.title.en}>
                  <h2>{c.title[lang]}</h2>
                  <ul>{c.items.map((i) => <li key={i.label.en}><Link href={`/${lang}${i.href}`}>{i.label[lang]}</Link></li>)}</ul>
                </div>
              ))}
            </div>
            <div className="legal">
              <p>{ar
                ? <><bdi>{site.legalName}</bdi>، شركة مسجلة في إنجلترا وويلز برقم <bdi>{site.companyNumber}</bdi>.</>
                : <>{site.legalName} is registered in England and Wales, company number {site.companyNumber}.</>}
                {site.registeredOffice && <> {ar ? 'المكتب المسجل:' : 'Registered office:'} <bdi>{site.registeredOffice}</bdi></>}</p>
              <p style={{ marginTop: '.5rem' }}>{ar
                ? 'اعتمادنا خاص وطوعي، وليس اعترافاً من الحكومة البريطانية أو Ofqual أو UKAS أو أي جهة تنظيمية مهنية.'
                : 'Our accreditation is private and voluntary. It is not recognition by the UK government, Ofqual, UKAS or a professional regulator.'}</p>
            </div>
          </div>
        </footer>
    </>
  );
}
