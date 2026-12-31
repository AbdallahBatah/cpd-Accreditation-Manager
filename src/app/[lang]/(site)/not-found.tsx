import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="band"><div className="wrap split">
      <div lang="en" dir="ltr"><h1 style={{ fontSize: '2.2rem' }}>This page does not exist</h1><p>The address may have changed. Start from the <Link href="/en">home page</Link> or <Link href="/en/verify">check a reference</Link>.</p></div>
      <div lang="ar" dir="rtl"><h2 style={{ fontSize: '2rem' }}>هذه الصفحة غير موجودة</h2><p>ربما تغيّر العنوان. ابدأ من <Link href="/ar">الصفحة الرئيسية</Link> أو <Link href="/ar/verify">تحقّق من رقم مرجعي</Link>.</p></div>
    </div></div>
  );
}
