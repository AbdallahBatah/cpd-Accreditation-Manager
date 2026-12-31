import type { MetadataRoute } from 'next';
import { services } from '@/content/services';
import { langs } from '@/lib/i18n';
import { site } from '@/lib/site';

const paths = ['', '/about', '/accreditation', ...services.map((s) => `/accreditation/${s.slug}`), '/trainer-certification', '/how-it-works', '/benefits', '/readiness', '/resources', '/providers', '/verify', '/faq', '/who-can-apply', '/after-accreditation', '/complaints-and-appeals', '/learners', '/contact', '/terms', '/privacy', '/cookies', '/accessibility'];

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.flatMap((p) => langs.map((l) => ({
    url: `${site.url}/${l}${p}`,
    alternates: { languages: { en: `${site.url}/en${p}`, ar: `${site.url}/ar${p}` } },
  })));
}
