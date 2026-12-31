import 'server-only';
import { field, webAddress, words } from './form';
import type { Lang } from './i18n';
import { currencies, plainAmount, readAmount } from './money';

/** What a course page says to learners: price, booking page and a few lines about it. */
export function readSale(d: FormData, lang: Lang) {
  const say = words(lang); const errors: Record<string, string> = {};
  const typed = field(d, 'price', 20), amount = typed ? readAmount(typed) : null, currency = field(d, 'currency', 3) || 'GBP', link = field(d, 'bookingUrl', 300), url = link ? webAddress(link) : null;
  if (typed && (!amount || amount < 0)) errors.price = say('Enter an amount such as 450 or 450.50.', 'أدخل مبلغاً مثل 450 أو 450.50.');
  if (!(currency in currencies)) errors.currency = say('Choose a currency.', 'اختر العملة.');
  if (link && !url) errors.bookingUrl = say('Enter a web address such as example.com.', 'أدخل عنوان موقع مثل example.com.');
  return { errors, values: { price: amount ? plainAmount(amount) : null, currency, bookingUrl: url, about: field(d, 'about', 1200) || null } };
}
