import type { ReactNode } from 'react';

/** Narrow page used for signing in, registering and the links sent by email. */
export function Narrow({ title, lead, children, wide }: { title: string; lead?: ReactNode; children?: ReactNode; wide?: boolean }) {
  return (
    <section className="band sheet"><div className={wide ? 'narrow wide' : 'narrow'}>
      <h1>{title}</h1>
      {lead && <p className="lead">{lead}</p>}
      <div className="sheet-body">{children}</div>
    </div></section>
  );
}
