import Link from 'next/link';
import { ContactForm } from '@/components/ContactForm';
import { PageHead } from '@/components/ui';
import { services } from '@/content/services';
import { pageMeta } from '@/lib/meta';
import { one, read, type PageParams } from '@/lib/page';
import { site } from '@/lib/site';

const title = { en: 'Contact us', ar: 'تواصل معنا' };
const lead = { en: 'Ask for a quotation, put a question to us or report a problem. English and Arabic are both welcome.', ar: 'اطلب عرض سعر أو اطرح سؤالاً أو أبلغ عن مشكلة، بالعربية أو الإنجليزية.' };
export const generateMetadata = async ({ params }: PageParams) => pageMeta((await params).lang, '/contact', title, lead);

export default async function Page({ params, searchParams }: PageParams) {
  const { lang, L } = await read(params);
  const q = await searchParams;
  const type = one(q.type), service = one(q.service);
  return (
    <>
      <PageHead lang={lang} title={title} lead={lead} />
      <section className="band"><div className="wrap split lean">
        <div>
          <h2 style={{ fontSize: '1.5rem' }}>{L({ en: 'For a useful quotation', ar: 'للحصول على عرض سعر دقيق' })}</h2>
          <ul className="stars">
            <li>{L({ en: 'Tell us how many activities you have and their categories', ar: 'أخبرنا بعدد الأنشطة وفئاتها' })}</li>
            <li>{L({ en: 'Say where and in which language you deliver them', ar: 'اذكر أين تقدّمها وبأي لغة' })}</li>
            <li>{L({ en: 'Mention any date you are working towards', ar: 'اذكر أي موعد تعمل على أساسه' })}</li>
            <li>{L({ en: 'Not sure of the category? Leave it blank and describe the activity', ar: 'لست متأكداً من الفئة؟ اتركها فارغة وصف النشاط' })}</li>
          </ul>
          <p style={{ marginTop: '1.4rem' }}><Link href={`/${lang}/accreditation`}>{L({ en: 'Compare the nine categories', ar: 'قارن بين الفئات التسع' })}</Link></p>
          <h2 style={{ fontSize: '1.5rem', marginTop: '2.5rem' }}>{L({ en: 'What happens next', ar: 'ما الذي يحدث بعد ذلك' })}</h2>
          <ul className="stars">
            <li>{L({ en: 'We read your message and may ask for a missing detail', ar: 'نقرأ رسالتك وقد نسألك عن تفصيل ناقص' })}</li>
            <li>{L({ en: 'For a quotation, we confirm the activities and categories with you', ar: 'لعرض السعر، نؤكد معك الأنشطة والفئات' })}</li>
            <li>{L({ en: 'You receive a written quotation and decide whether to go ahead', ar: 'تتلقى عرضاً مكتوباً ثم تقرر هل تتابع' })}</li>
          </ul>
          {(site.email || site.phone) && <><h2 style={{ fontSize: '1.5rem', marginTop: '2.5rem' }}>{L({ en: 'Other ways to reach us', ar: 'طرق أخرى للتواصل' })}</h2>
            {site.email && <p><a href={`mailto:${site.email}`}><bdi>{site.email}</bdi></a></p>}
            {site.phone && <p><a href={`tel:${site.phone.replace(/[^+\d]/g, '')}`}><bdi>{site.phone}</bdi></a></p>}</>}
        </div>
        <ContactForm key={`${type}-${service}`} lang={lang} services={services.map(({ slug, name }) => ({ slug, name }))} initialKind={type} initialService={service} referral={one(q.ref).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)} />
      </div></section>
    </>
  );
}
