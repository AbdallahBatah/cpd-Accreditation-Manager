import type { T } from './i18n';
const x = (en: string, ar: string): T => ({ en, ar });
export const uploadText: Record<string, T> = {
  ok: x('File added.', 'أُضيف الملف.'),
  infected: x('This file was blocked because it may be harmful. Check your device, then try a clean copy.', 'مُنع هذا الملف لأنه قد يكون ضاراً. افحص جهازك ثم جرّب نسخة سليمة.'),
  size: x('The file is too large. The limit is 10 MB.', 'الملف كبير جداً. الحد الأقصى 10 ميغابايت.'),
  type: x('Use a PDF, Word, Excel, PowerPoint, JPG or PNG file.', 'استخدم ملف PDF أو Word أو Excel أو PowerPoint أو JPG أو PNG.'),
  none: x('Choose a file first.', 'اختر ملفاً أولاً.'),
  many: x('This activity has reached its limit of files. Remove one first.', 'بلغ هذا النشاط الحد الأقصى من الملفات. احذف ملفاً أولاً.'),
  slow: x('Too many uploads. Please wait an hour.', 'عمليات رفع كثيرة. يرجى الانتظار ساعة.'),
  locked: x('This application can no longer be changed.', 'لم يعد من الممكن تعديل هذا الطلب.'),
  refused: x('Your access does not allow this. Sign in again if you left the page open for long.', 'صلاحيتك لا تسمح بذلك. سجّل الدخول من جديد إذا بقيت الصفحة مفتوحة طويلاً.'),
  failed: x('The file could not be saved. Please try again.', 'تعذّر حفظ الملف. يرجى المحاولة مرة أخرى.'),
};
