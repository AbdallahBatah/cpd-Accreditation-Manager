import type { T } from '@/lib/i18n';

/** Ready designs. Each one covers the upper part of the page; see src/lib/design.ts for what is always drawn below and above it. */
const body = (tone: { label?: string; name?: string } = {}) => `
  <p class="small">This certifies that</p>
  <p class="learner"${tone.name ? ` style="color:${tone.name}"` : ''}>{{learner}}</p>
  <p class="small">completed the accredited CPD activity</p>
  <p class="course">{{course}}</p>
  <p class="by">delivered by {{provider}}</p>
  <p class="more">{{trainers}}</p>
  <p class="more">{{statement}}</p>`;
const css = 'p{margin:0}.small{font-size:16px;color:#565b78}.learner{font-size:38px;font-weight:700;color:#b30f16;margin:2px 0 6px}.course{font-size:25px;font-weight:600;margin:4px 0 2px}.by{font-size:16px}.more{font-size:14px;margin-top:3px}';

export const readyDesigns: { key: string; name: T; html: string | null }[] = [
  { key: 'classic', name: { en: 'Classic', ar: 'الكلاسيكي' }, html: null },
  { key: 'centred', name: { en: 'Centred', ar: 'المتوسط' }, html: `<style>${css}</style><div data-seal="center" style="text-align:center;padding:108px 60px 0">
  <h1 style="font-size:36px;margin:0 0 10px">Certificate of completion</h1>${body()}
</div><div style="position:absolute;right:24px;top:18px;width:150px;height:76px;text-align:right"><img src="{{logo}}" style="width:150px;height:76px"></div>` },
  { key: 'banner', name: { en: 'Navy banner', ar: 'الشريط الكحلي' }, html: `<style>${css}</style><div data-seal="left"><div style="background:#1a205f;height:128px;padding:36px 0 0 178px;color:#ffffff"><h1 style="font-size:40px;margin:0">Certificate of completion</h1></div>
<div style="height:5px;background:#b30f16"></div><div style="padding:22px 50px 0">${body()}</div></div><div style="position:absolute;right:26px;top:22px;width:150px;height:84px;background:#ffffff;border-radius:4px;padding:6px" data-if="logo"><img src="{{logo}}" style="width:138px;height:72px"></div>` },
  { key: 'side', name: { en: 'Side panel', ar: 'اللوحة الجانبية' }, html: `<style>${css}</style><div data-seal="right"><div style="position:absolute;right:0;top:0;width:196px;height:100%;background:#eef0f8;border-left:4px solid #b30f16"></div>
<div style="position:absolute;right:23px;top:180px;width:150px;height:100px"><img src="{{logo}}" style="width:150px;height:100px"></div>
<div style="width:806px;padding:34px 0 0 50px"><h1 style="font-size:42px;margin:0 0 4px">Certificate of completion</h1><div style="width:90px;height:5px;background:#b30f16;margin:0 0 20px"></div>${body()}</div></div>` },
  { key: 'formal', name: { en: 'Formal', ar: 'الرسمي' }, html: `<style>${css}</style><div style="position:absolute;left:10px;top:10px;right:10px;bottom:4px;border:1px solid #b08a3c"></div><div style="position:absolute;left:16px;top:16px;right:16px;bottom:10px;border:3px solid #b08a3c"></div>
<div data-seal="center" style="text-align:center;padding:116px 90px 0"><h1 style="font-size:30px;font-weight:600;text-transform:uppercase;margin:0 0 8px">Certificate of completion</h1><div style="width:260px;height:2px;background:#b08a3c;margin:0 auto 10px"></div>${body({ name: '#1a205f' })}</div>
<div style="position:absolute;right:34px;top:32px;width:140px;height:70px;text-align:right"><img src="{{logo}}" style="width:140px;height:70px"></div>` },
  { key: 'bold', name: { en: 'Bold', ar: 'الجريء' }, html: `<style>${css}</style><div style="position:absolute;left:0;top:0;width:18px;height:100%;background:#b30f16"></div><div style="position:absolute;left:18px;top:0;width:8px;height:100%;background:#1a205f"></div>
<div data-seal="right" style="padding:30px 200px 0 62px"><h1 style="font-size:54px;line-height:1.05;margin:0 0 16px">Certificate<br>of completion</h1>${body()}</div>
<div style="position:absolute;right:26px;top:170px;width:140px;height:90px;text-align:right"><img src="{{logo}}" style="width:140px;height:90px"></div>` },
];
export const isReady = (k: string | null | undefined) => readyDesigns.some((d) => d.key === k);

export const sampleDesign = `<!-- International CPD: sample certificate design.
Change colours, sizes, positions and pictures, then upload the file. Our team approves it before it can be used.

The design is 1026 x 453 px, the upper part of a landscape A4 page. The site always draws the frame, the International CPD seal,
the CPD hours, dates, reference, signatures, certificate number, QR code and legal line. data-seal chooses where the seal stands: left, center or right.

These must stay: {{learner}} {{course}} {{provider}} {{trainers}} {{statement}}
and the words "Certificate of completion" and "completed the accredited CPD activity".
You can also use {{hours}} {{started}} {{date}} {{days}} {{issued}} and, as a picture, {{logo}}.

Works: div, p, h1 to h3, span, b, br, hr, img with PNG or JPG data; <style> with tag, .class and #id;
position:absolute, width, height, margin, padding, background colour, border, border-radius, opacity,
color, font-size, font-weight, text-align, line-height, text-transform.
Does not work: scripts, flex and grid, other fonts, background pictures, links to other files. -->
<style>
  p { margin: 0 }
  .small { font-size: 16px; color: #565b78 }
  .learner { font-size: 38px; font-weight: 700; color: #b30f16; margin: 2px 0 6px }
  .course { font-size: 25px; font-weight: 600; margin: 4px 0 2px }
  .more { font-size: 14px; margin-top: 3px }
</style>
<div data-seal="center" style="text-align: center; padding: 108px 60px 0">
  <h1 style="font-size: 36px; margin: 0 0 10px">Certificate of completion</h1>
  <p class="small">This certifies that</p>
  <p class="learner">{{learner}}</p>
  <p class="small">completed the accredited CPD activity</p>
  <p class="course">{{course}}</p>
  <p>delivered by {{provider}}</p>
  <p class="more">{{trainers}}</p>
  <p class="more">{{statement}}</p>
</div>
<div style="position: absolute; right: 24px; top: 18px; width: 150px; height: 76px"><img src="{{logo}}" style="width: 150px; height: 76px"></div>
`;
