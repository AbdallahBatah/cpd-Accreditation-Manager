import 'server-only';
import { createHash } from 'node:crypto';
import { benefits } from '@/content/benefits';
import { faqs } from '@/content/faq';
import { guides } from '@/content/guides';
import inline from '@/content/inline-texts.json';
import { legal, legalVersion } from '@/content/legal';
import { checkLinks, footerNav, menu, processLinks } from '@/content/nav';
import { groups, services } from '@/content/services';
import { stages } from '@/content/stages';
import { db } from '@/db';
import { siteEntries, siteSettings, siteTexts } from '@/db/schema';
import type { Lang, T } from './i18n';
import { site } from './site';

/*
 * Staff can reword any text of the public site. The wording in the code is the original; the database holds only what was changed.
 * Texts in src/content are shared objects, so a change is written into them. Texts written inside a page go through text().
 */
export type Entry = typeof siteEntries.$inferSelect;
export type PageTexts = { id: string; label: T; path?: string; keys: string[] };

const keyOf = (t: T) => createHash('sha256').update(`${t.en}\u0000${t.ar}`).digest('hex').slice(0, 24);
const raw = (t: T) => `${t.en}\u0000${t.ar}`;
const isText = (v: object): v is T => typeof (v as T).en === 'string' && typeof (v as T).ar === 'string';

/** Every editable text by its key, as first written. */
export const originals = new Map<string, T>();
const objects = new Map<T, string>();
const pages = new Map<string, PageTexts>();

function add(id: string, value: unknown) {
  if (!value || typeof value !== 'object') return;
  if (!isText(value)) { for (const v of Object.values(value)) add(id, v); return; }
  if (value.en === value.ar) return;
  const key = objects.get(value) ?? keyOf(value);
  if (!originals.has(key)) originals.set(key, { en: value.en, ar: value.ar });
  objects.set(value, key);
  const page = pages.get(id)!;
  if (!page.keys.includes(key)) page.keys.push(key);
}
const x = (en: string, ar: string): T => ({ en, ar });
const shape: [string, T, string | undefined, unknown][] = [
  ['home', x('Home page', 'الصفحة الرئيسية'), '', null],
  ['menu', x('Menu and footer', 'القائمة وأسفل الصفحة'), '', [menu, processLinks, checkLinks, footerNav]],
  ['shared', x('Bands shown on many pages', 'أجزاء تظهر في صفحات كثيرة'), undefined, null],
  ['accreditation', x('Accreditation categories', 'فئات الاعتماد'), '/accreditation', groups],
  ...services.map((s): [string, T, string, unknown] => [s.slug, { ...s.name }, `/accreditation/${s.slug}`, s]),
  ['how-it-works', x('How it works', 'كيف نعمل'), '/how-it-works', stages],
  ['who-can-apply', x('Who can apply', 'من يمكنه التقديم'), '/who-can-apply', guides.who],
  ['readiness', x('Evidence checklist', 'قائمة الأدلة'), '/readiness', null],
  ['after-accreditation', x('After accreditation', 'بعد الاعتماد'), '/after-accreditation', guides.after],
  ['benefits', x('Benefits', 'المزايا'), '/benefits', benefits],
  ['trainer-certification', x('Trainers', 'المدربون'), '/trainer-certification', null],
  ['verify', x('Verify an accreditation', 'التحقق من اعتماد'), '/verify', null],
  ['providers', x('Provider directory', 'دليل المزوّدين'), '/providers', null],
  ['learners', x('Learners and employers', 'المتعلمون وأصحاب العمل'), '/learners', guides.learners],
  ['resources', x('CPD hours and resources', 'ساعات CPD والموارد'), '/resources', null],
  ['faq', x('Questions and answers', 'أسئلة وأجوبة'), '/faq', faqs],
  ['about', x('About us', 'من نحن'), '/about', null],
  ['contact', x('Contact', 'تواصل معنا'), '/contact', null],
  ['complaints-and-appeals', x('Complaints and appeals', 'الشكاوى والتظلّمات'), '/complaints-and-appeals', guides.complaints],
  ['terms', x('Terms of use', 'شروط الاستخدام'), '/terms', legal.terms],
  ['privacy', x('Privacy', 'الخصوصية'), '/privacy', legal.privacy],
  ['cookies', x('Cookies', 'ملفات الارتباط'), '/cookies', legal.cookies],
  ['accessibility', x('Accessibility', 'إتاحة الوصول'), '/accessibility', legal.accessibility],
];
for (const [id, label, path, value] of shape) {
  pages.set(id, { id, label, path, keys: [] });
  add(id, (inline as Record<string, T[]>)[id]?.map((t) => ({ ...t })));
  add(id, value);
}
export const pageTexts = [...pages.values()].filter((p) => p.keys.length);
const legalKeys = new Set(['terms', 'privacy'].flatMap((id) => pages.get(id)!.keys));

type Snapshot = { texts: Map<string, T>; entries: Entry[]; settings: Record<string, string>; edition: string };
let now: Snapshot = { texts: new Map(), entries: [], settings: {}, edition: legalVersion };
let readAt = 0;
let reading: Promise<void> | undefined;
const fromEnv = { email: site.email, phone: site.phone, registeredOffice: site.registeredOffice };
export const settingKeys = ['email', 'phone', 'registeredOffice'] as const;
const FRESH_MS = 15_000;

async function load() {
  const d = db();
  const [texts, entries, settings] = await Promise.all([d.select().from(siteTexts), d.select().from(siteEntries).orderBy(siteEntries.position, siteEntries.createdAt), d.select().from(siteSettings)]);
  const byKey = new Map(texts.map((t) => [t.key, t]));
  const changed = new Map<string, T>();
  for (const [key, was] of originals) { const t = byKey.get(key); if (t) changed.set(raw(was), { en: t.en, ar: t.ar }); }
  for (const [object, key] of objects) { const t = byKey.get(key) ?? originals.get(key)!; object.en = t.en; object.ar = t.ar; }
  const edits = texts.filter((t) => legalKeys.has(t.key)).map((t) => t.updatedAt.toISOString()).sort();
  now = { texts: changed, entries, settings: Object.fromEntries(settings.map((s) => [s.key, s.value])), edition: edits.length ? `${legalVersion}, edited ${edits.at(-1)}` : legalVersion };
  for (const k of settingKeys) site[k] = now.settings[k] ?? fromEnv[k];
  readAt = Date.now();
}

/** Keeps the texts up to date. If the database is slow or away, the site goes on with what it has. */
export async function syncContent(force = false) {
  if (!process.env.DATABASE_URL) return;
  if (!force && Date.now() - readAt < FRESH_MS) return;
  const run = force ? load() : (reading ??= load().finally(() => { reading = undefined; }));
  const safe = run.catch((e) => { readAt = Math.max(readAt, Date.now() - FRESH_MS + 5_000); console.error('Could not read the site content:', e instanceof Error ? e.message : 'unknown error'); });
  if (force) return safe;
  // After the first read, visitors never wait for a refresh longer than a moment.
  await Promise.race([safe, new Promise((r) => setTimeout(r, readAt ? 400 : 4_000))]);
}

export const text = (t: T): T => (objects.has(t) ? t : now.texts.get(raw(t)) ?? t);
export const wording = (lang: Lang) => (t: T) => text(t)[lang];
export const legalEdition = () => now.edition;
export const entries = (kind: 'page' | 'question') => now.entries.filter((e) => e.kind === kind && e.published);
