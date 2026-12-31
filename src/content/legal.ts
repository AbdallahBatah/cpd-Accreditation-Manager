import type { T } from '@/lib/i18n';
import { site } from '@/lib/site';
const x = (en: string, ar: string): T => ({ en, ar });
type Doc = { title: T; lead: T; sections: { h: T; p: T[] }[] };

/** Saved with each acceptance. Change it whenever the terms or the privacy notice change. */
export const legalVersion = '2026-12-29 working text';

/** Working text that describes what this version of the site does. It needs legal review before launch. */
export const legal: Record<'terms' | 'privacy' | 'cookies' | 'accessibility', Doc> = {
  privacy: {
    title: x('Privacy notice', 'إشعار الخصوصية'),
    lead: x('What we collect through this website, why, and what you can ask us to do.', 'ما الذي نجمعه عبر هذا الموقع، ولماذا، وما الذي يمكنك أن تطلبه منا.'),
    sections: [
      { h: x('Who is responsible', 'الجهة المسؤولة'), p: [x(`${site.legalName}, company number ${site.companyNumber}, registered in England and Wales, decides how your data is used. To contact us about privacy, use the contact form and choose “Ask about my personal data”.`, `${site.legalName}، شركة رقم ${site.companyNumber} مسجلة في إنجلترا وويلز، هي الجهة التي تحدد كيفية استخدام بياناتك. للتواصل بشأن الخصوصية استخدم نموذج التواصل واختر «الاستفسار عن بياناتي الشخصية».`)] },
      { h: x('What we collect', 'ما الذي نجمعه'), p: [x('When you send the contact form we store your name, email address, message and language, plus your organisation, country and accreditation interests if you give them. Name, email and message are needed for a reply. The rest is optional.', 'عند إرسال نموذج التواصل نحفظ اسمك وبريدك الإلكتروني ورسالتك ولغتك، إضافة إلى مؤسستك وبلدك والفئات التي تهمك إن أدخلتها. الاسم والبريد والرسالة ضرورية للرد، وما عداها اختياري.'), x('The company that hosts the site may keep technical logs, such as IP addresses, to keep the service secure.', 'قد تحتفظ الشركة المستضيفة للموقع بسجلات تقنية، مثل عناوين IP، للحفاظ على أمن الخدمة.')] },
      { h: x('If you open an account', 'إذا فتحت حساباً'), p: [x('We also store your country, role, organisation and registration number, or your LinkedIn and Instagram addresses if you apply in your own name, and any phone number and postal address you add. We keep a record of what you agreed to, the emails we send, and security events such as sign-ins and changes, with the device and IP address used to sign in. We need these to run the account, keep it secure and know who is applying. News by email is sent only if you ticked that box.', 'نحفظ أيضاً بلدك وصفتك ومؤسستك ورقم تسجيلها، أو رابطي LinkedIn وInstagram إذا كنت تتقدم باسمك الشخصي، وأي رقم هاتف أو عنوان بريدي تضيفه. ونحتفظ بسجل لما وافقت عليه والرسائل التي نرسلها والأحداث الأمنية مثل تسجيل الدخول والتغييرات، مع الجهاز وعنوان IP المستخدمين عند الدخول. نحتاج إلى ذلك لتشغيل الحساب وحمايته ومعرفة مقدّم الطلب. ولا نرسل الأخبار بالبريد إلا إذا اخترت ذلك.')] },
      { h: x('If you send an application', 'إذا أرسلت طلب اعتماد'), p: [x('We store the details of each activity, the files you upload, your answers to our questions, a copy of the application as you sent it, and how the fee was settled. We also record who opened or changed files. We use this to prepare your quotation and check that the application is complete. Files are checked for harmful software, and no artificial intelligence reads or scores them. Please cover the personal details of learners before you upload anything.', 'نحفظ بيانات كل نشاط والملفات التي ترفعها وردودك على أسئلتنا ونسخة من الطلب كما أرسلته وطريقة تسوية الرسوم. ونسجّل أيضاً من فتح الملفات أو غيّرها. نستخدم ذلك لإعداد عرض السعر والتحقق من اكتمال الطلب. تُفحص الملفات من البرمجيات الضارة، ولا يقرأها أو يقيّمها أي ذكاء اصطناعي. يرجى إخفاء البيانات الشخصية للمتعلمين قبل رفع أي ملف.')] },
      { h: x('Why we use it', 'لماذا نستخدمه'), p: [x('We use your details to answer you and, if you ask for one, to prepare a quotation. The legal basis is taking steps at your request before a contract, or our legitimate interest in replying to enquiries. We do not add you to a marketing list because you wrote to us.', 'نستخدم بياناتك للرد عليك ولإعداد عرض سعر إن طلبته. والأساس القانوني هو اتخاذ خطوات بناءً على طلبك قبل التعاقد، أو مصلحتنا المشروعة في الرد على الاستفسارات. ولا نضيفك إلى قائمة تسويقية لمجرد أنك راسلتنا.')] },
      { h: x('Who sees it', 'من يطلع عليه'), p: [x('Staff who deal with enquiries. Only our administration staff can open the answers and files in an application. Our hosting supplier also stores the data for us. We do not sell personal data.', 'الموظفون المسؤولون عن الاستفسارات. ولا يفتح إجابات الطلب وملفاته إلا موظفو الإدارة. ويخزن البيانات نيابة عنا مزوّد الاستضافة. ولا نبيع البيانات الشخصية.')] },
      { h: x('How long we keep it', 'مدة الاحتفاظ'), p: [x('For as long as we need it to deal with your enquiry and any agreement that follows. You can ask us to delete it sooner.', 'طوال المدة اللازمة لمعالجة استفسارك وأي اتفاق يترتب عليه. ويمكنك أن تطلب حذفها قبل ذلك.')] },
      { h: x('Your rights', 'حقوقك'), p: [x('You can ask for a copy of your data, or ask us to correct it, delete it, limit its use or stop using it. We normally answer within one month, and will tell you if a complex request needs longer. If you are unhappy with our reply, you can complain to the UK Information Commissioner’s Office at ico.org.uk.', 'يمكنك أن تطلب نسخة من بياناتك أو تصحيحها أو حذفها أو تقييد استخدامها أو إيقافه. نرد عادةً خلال شهر واحد، ونخبرك إذا احتاج الطلب المعقد إلى وقت أطول. وإذا لم يرضك ردنا، يمكنك تقديم شكوى إلى مكتب مفوض المعلومات البريطاني عبر ico.org.uk.')] },
    ],
  },
  terms: {
    title: x('Terms of use', 'شروط الاستخدام'),
    lead: x('These terms cover this website. Accreditation itself is governed by a separate signed agreement.', 'تنظم هذه الشروط استخدام الموقع. أما الاعتماد نفسه فيخضع لاتفاقية منفصلة موقّعة.'),
    sections: [
      { h: x('Using the site', 'استخدام الموقع'), p: [x('You may read the site, use its tools and send genuine enquiries. Do not impersonate anyone, upload harmful code, try to get around security or collect records in bulk.', 'يمكنك قراءة الموقع واستخدام أدواته وإرسال استفسارات حقيقية. لا تنتحل شخصية أحد، ولا ترفع برمجيات ضارة، ولا تحاول تجاوز الحماية أو جمع السجلات بكميات كبيرة.')] },
      { h: x('No accreditation through the site alone', 'لا اعتماد بمجرد استخدام الموقع'), p: [x('Sending an enquiry, receiving a quotation, paying a fee or completing a checklist does not give you accreditation. Only a recorded decision by an authorised person does.', 'إرسال استفسار أو تلقي عرض سعر أو دفع رسوم أو إكمال قائمة تحقق لا يمنحك الاعتماد. لا يمنحه إلا قرار مسجل من شخص مخوّل.')] },
      { h: x('Public records', 'السجلات العامة'), p: [x('A record confirms the accreditation it names and its status. It does not confirm that a learner completed the activity. If you think a record is wrong, tell us through the contact form.', 'يؤكد السجل الاعتماد المذكور فيه وحالته، ولا يؤكد إكمال متعلم للنشاط. إذا رأيت خطأ في سجل فأخبرنا عبر نموذج التواصل.')] },
      { h: x('Our name and mark', 'اسمنا وعلامتنا'), p: [x('The International CPD name, seal and site content may not be copied for your own use. The accreditation mark may be used only with our written permission and within the approved scope.', 'لا يجوز نسخ اسم International CPD أو ختمها أو محتوى الموقع لاستخدامك الخاص. ولا تُستخدم علامة الاعتماد إلا بإذن مكتوب منا وضمن النطاق المعتمد.')] },
      { h: x('Our responsibility', 'مسؤوليتنا'), p: [x('We try to keep the site accurate and available but cannot promise it will never be interrupted. Nothing here limits a responsibility that the law does not allow us to limit, or your rights as a consumer.', 'نحرص على دقة الموقع وإتاحته، لكن لا يمكننا أن نعد بعدم انقطاعه. ولا يحد أي مما ورد هنا من مسؤولية لا يسمح القانون بتقييدها، ولا من حقوقك كمستهلك.')] },
    ],
  },
  cookies: {
    title: x('Cookies', 'ملفات الارتباط'),
    lead: x('You can read this website without any cookies. We use them only when you sign in to an account, and never for advertising or analytics.', 'يمكنك تصفح الموقع من دون أي ملفات ارتباط. لا نستخدمها إلا عند تسجيل الدخول إلى حساب، ولا نستخدمها أبداً للإعلانات أو التحليلات.'),
    sections: [
      { h: x('How your language is remembered', 'كيف نعرف لغتك'), p: [x('The language is part of the page address (/en or /ar), so nothing needs to be stored on your device.', 'اللغة جزء من عنوان الصفحة (/en أو /ar)، فلا حاجة لتخزين أي شيء على جهازك.')] },
      { h: x('When you sign in', 'عند تسجيل الدخول'), p: [x('One essential cookie, icpd.session_token, keeps you signed in for up to seven days, or until you sign out. It holds a random code, not your details. Staff who sign in with a code from their phone also receive icpd.two_factor for a few minutes. Accounts cannot work without these, so we do not ask for consent to them.', 'يُبقيك ملف ارتباط ضروري واحد اسمه icpd.session_token مسجلاً لمدة تصل إلى سبعة أيام أو حتى تسجل الخروج. يحتوي على رمز عشوائي لا على بياناتك. ويتلقى الموظفون الذين يدخلون برمز من الهاتف ملفاً آخر اسمه icpd.two_factor لبضع دقائق. لا تعمل الحسابات من دونهما، لذلك لا نطلب الموافقة عليهما.')] },
      { h: x('If this changes', 'إذا تغيّر ذلك'), p: [x('We will update this page first, and ask your permission before using anything that is not essential.', 'سنحدّث هذه الصفحة أولاً، ونطلب إذنك قبل استخدام أي شيء غير ضروري.')] },
    ],
  },
  accessibility: {
    title: x('Accessibility', 'إتاحة الوصول'),
    lead: x('We want everyone to be able to use this site, in English or Arabic.', 'نريد أن يتمكن الجميع من استخدام هذا الموقع بالعربية أو الإنجليزية.'),
    sections: [
      { h: x('What we aim for', 'ما الذي نسعى إليه'), p: [x('The site is designed with the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA as its target. You can use it with a keyboard, enlarge the text and pause the moving background on the home page. The background stays still if your device is set to reduce motion.', 'صُمم الموقع مستهدفاً إرشادات إتاحة محتوى الويب WCAG 2.2 بالمستوى AA. يمكنك استخدامه بلوحة المفاتيح وتكبير النص وإيقاف الخلفية المتحركة في الصفحة الرئيسية. وتبقى الخلفية ثابتة إذا كان جهازك مضبوطاً على تقليل الحركة.'), x('It has not yet been through an independent accessibility audit.', 'لم يخضع الموقع بعد لتدقيق مستقل في إتاحة الوصول.')] },
      { h: x('If something gets in your way', 'إذا واجهتك عقبة'), p: [x('Tell us through the contact form which page you were on and what happened. We can also send you information in another format.', 'أخبرنا عبر نموذج التواصل بالصفحة التي كنت فيها وما الذي حدث. ويمكننا أيضاً إرسال المعلومات إليك بصيغة أخرى.')] },
    ],
  },
};
