import type { ReactNode } from 'react';

const drawings: Record<string, ReactNode> = {
  home: <><path d="M6 22L24 7l18 15v20H6z" /><path className="i-red" d="M19 42V29h10v13" /></>,
  applications: <><path d="M10 5h20l8 8v30H10zM30 5v8h8" /><path className="i-red" d="M16 22h16M16 29h16M16 36h9" /></>,
  enquiries: <><path d="M5 10h38v28H5z" /><path className="i-red" d="M5 12l19 15 19-15" /></>,
  clients: <><path d="M8 42V8h20v34M28 20h12v22M4 42h40" /><path className="i-red" d="M14 15h8M14 22h8M14 29h8M34 27h.1M34 34h.1" /></>,
  courses: <><circle cx="24" cy="18" r="13" /><path d="M16 29l-3 14 11-5 11 5-3-14" /><path className="i-red" d="M18 18l4 4 8-8" /></>,
  providers: <><path d="M24 44S9 30 9 19a15 15 0 0 1 30 0c0 11-15 25-15 25z" /><circle className="i-red" cx="24" cy="19" r="5.5" /></>,
  certificates: <><path d="M5 7h38v27H27M5 7v27h8" /><path d="M12 15h24M12 22h12" /><circle className="i-red" cx="20" cy="32" r="6" /><path className="i-red" d="M16.500 37v7l3.500-2 3.500 2v-7" /></>,
  library: <><path d="M6 8h9v33H6zM15 12h9v29h-9z" /><path className="i-red" d="M27 13l8-2 7 28-8 2z" /></>,
  finance: <><path d="M5 13h38v26H5zM5 21h38" /><circle className="i-red" cx="33" cy="31" r="4" /><path className="i-red" d="M11 31h10" /></>,
  invoices: <><path d="M9 5h30v38l-5-4-5 4-5-4-5 4-5-4-5 4z" /><path className="i-red" d="M16 15h16M16 22h16M24 29h8" /></>,
  content: <><path d="M5 8h38v32H5zM5 16h38" /><path className="i-red" d="M12 24h14M12 31h9M31 33l2-6 7-7 4 4-7 7z" /></>,
  settings: <><path d="M6 13h36M6 24h36M6 35h36" /><circle className="i-red" cx="16" cy="13" r="4" /><circle className="i-red" cx="32" cy="24" r="4" /><circle className="i-red" cx="20" cy="35" r="4" /></>,
  people: <><circle cx="17" cy="15" r="7" /><path d="M4 41c0-9 5-14 13-14s13 5 13 14z" /><path className="i-red" d="M37 12v12M31 18h12" /></>,
  events: <><circle cx="24" cy="24" r="18" /><path className="i-red" d="M24 13v11l8 5" /></>,
};
export const StaffIcon = ({ name }: { name: string }) => (
  <svg className="c-icon" viewBox="0 0 48 48" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{drawings[name]}</svg>
);
