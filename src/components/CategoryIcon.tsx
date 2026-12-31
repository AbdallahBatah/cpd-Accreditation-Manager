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
/** Drawings for the menu, in the same hand as the categories. */
const menuDrawings: Record<string, ReactNode> = {
  '/how-it-works': <><path d="M5 38h9v-8h10v-8h10v-8h9" /><path className="i-red" d="M36 7l7 7-7 7" /></>,
  '/who-can-apply': <><path d="M8 42V14l16-8 16 8v28zM4 42h40" /><path className="i-red" d="M20 42V32h8v10M16 19h4M28 19h4M16 26h4M28 26h4" /></>,
  '/readiness': <><path d="M10 9h28v34H10zM18 5h12v8H18z" /><path className="i-red" d="M16 21l3 3 5-5M16 32l3 3 5-5M28 22h5M28 33h5" /></>,
  '/after-accreditation': <><path d="M41 20A18 18 0 0 0 9 14M7 28a18 18 0 0 0 32 6M9 6v8h8M39 42v-8h-8" /><path className="i-red" d="M17 24l5 5 10-10" /></>,
  '/benefits': <><circle cx="24" cy="18" r="13" /><path d="M16 29l-3 14 11-5 11 5-3-14" /><path className="i-red" d="M24 10l2.4 5 5.6.7-4.100 3.800 1.100 5.500-5-2.700-5 2.700 1.100-5.500-4.100-3.800 5.600-.7z" /></>,
  '/complaints-and-appeals': <><path d="M5 8h38v26H24l-10 8v-8H5z" /><path className="i-red" d="M24 14v9M24 28v.1" /></>,
  '/providers': <><path d="M24 44S9 30 9 19a15 15 0 0 1 30 0c0 11-15 25-15 25z" /><circle className="i-red" cx="24" cy="19" r="5.500" /></>,
  '/calendar': <><path d="M5 10h38v32H5zM5 19h38M15 5v9M33 5v9" /><path className="i-red" d="M15 27h5M28 27h5M15 34h5" /></>,
  '/my-certificates': <><path d="M6 7h36v26H26M6 7v26h9M14 15h20M14 21h12" /><circle className="i-red" cx="20" cy="33" r="5.500" /><path className="i-red" d="M17 38v6l3-2 3 2v-6" /></>,
  '/learners': <><circle cx="17" cy="15" r="7" /><path d="M4 41c0-9 5-14 13-14s13 5 13 14z" /><path className="i-red" d="M30 9a7 7 0 0 1 0 12M35 28c6 2 9 6 9 13h-7" /></>,
  '/resources': <><circle cx="24" cy="26" r="17" /><path d="M19 4h10M24 4v5" /><path className="i-red" d="M24 16v10l7 5" /></>,
  '/faq': <><path d="M5 7h38v28H29l-5 7-5-7H5z" /><path className="i-red" d="M19 17a5 5 0 1 1 7 4.500c-1.500.700-2 1.500-2 3.500M24 29.500v.1" /></>,
  ask: <><path d="M5 8h30v21H18l-7 7v-7H5z" /><path className="i-red" d="M12 16h16M12 22h10M40 16h3v20h-5v6l-7-6h-8" /></>,
  separate: <><circle cx="13" cy="15" r="6" /><circle cx="35" cy="15" r="6" /><path d="M4 38c0-7 3-11 9-11s9 4 9 11zM26 38c0-7 3-11 9-11s9 4 9 11z" /><path className="i-red" d="M24 5v6M24 16v6M24 43v-2" /></>,
  verify: <><path d="M31 31l12 12" /><circle cx="20" cy="20" r="15" /><path className="i-red" d="M13 20l5 5 9-10" /></>,
};
export const CategoryIcon = ({ slug }: { slug: string }) => (
  <svg className="c-icon" viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{drawings[slug] ?? menuDrawings[slug]}</svg>
);
