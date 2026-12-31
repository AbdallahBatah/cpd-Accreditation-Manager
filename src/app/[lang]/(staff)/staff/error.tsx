'use client';

import { usePathname } from 'next/navigation';
export default function Problem({ reset }: { reset: () => void }) {
  const ar = usePathname().startsWith('/ar');
  return (
    <section className="band"><div className="narrow stack">
      <h1>{ar ? 'تعذّر فتح هذه الصفحة' : 'This page could not be opened'}</h1>
      <p>{ar ? 'حدثت مشكلة لدينا. لم تُفقد بياناتك المحفوظة.' : 'Something went wrong on our side. Nothing you saved has been lost.'}</p>
      <button className="btn" onClick={reset}>{ar ? 'حاول مرة أخرى' : 'Try again'}</button>
    </div></section>
  );
}
