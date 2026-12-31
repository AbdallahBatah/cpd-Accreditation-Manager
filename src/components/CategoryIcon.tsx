import type { ReactNode } from 'react';

/** One drawing for each accreditation category. `i-red` parts take the accent colour. */
const drawings: Record<string, ReactNode> = {
  'face-to-face-courses': <><path d="M7 9h34v21H7zM24 30v4M15 41l9-7 9 7" /><path className="i-red" d="M14 16h13M14 22h20" /></>,
  'live-online-courses': <><path d="M5 10h38v25H5zM17 42h14M24 35v7" /><circle className="i-red" cx="24" cy="19" r="4" /><path className="i-red" d="M16 30c1-4 4-6 8-6s7 2 8 6" /></>,
  'recorded-courses': <><path d="M5 10h38v28H5z" /><path className="i-red" d="M20 17v11l9-5.5zM11 33h26" /></>,
  'workshops-and-webinars': <><circle cx="24" cy="24" r="9" /><circle className="i-red" cx="24" cy="7" r="3.5" /><circle className="i-red" cx="41" cy="24" r="3.5" /><circle className="i-red" cx="24" cy="41" r="3.5" /><circle className="i-red" cx="7" cy="24" r="3.5" /></>,
  'conferences-with-courses': <><path d="M6 12h36v30H6zM6 20h36M15 7v9M33 7v9" /><path className="i-red" d="M13 27h9v9h-9zM27 28h8M27 35h8" /></>,
  'conferences-and-talks': <><path d="M13 22h22l-3 20H16zM24 22v-6" /><path className="i-red" d="M24 16l6-8M20 31h8" /><circle className="i-red" cx="31.5" cy="6.5" r="2.5" /></>,
  'face-to-face-diplomas': <><path d="M4 18l20-9 20 9-20 9zM13 23v10c6 5 16 5 22 0V23" /><path className="i-red" d="M40 20v14M37 38h6" /></>,
  'online-diplomas': <><path d="M8 7h32v24H8z" /><path className="i-red" d="M14 14h20M14 20h12" /><circle cx="32" cy="31" r="6" /><path d="M28.5 36l-2 8 5.5-3 5.5 3-2-8" /></>,
  'learning-platforms': <><path d="M5 8h38v32H5zM5 16h38M17 16v24" /><path className="i-red" d="M22 23h15M22 29h15M22 35h9M9 23h4M9 29h4" /></>,
};
export const CategoryIcon = ({ slug }: { slug: string }) => (
  <svg className="c-icon" viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{drawings[slug]}</svg>
);
