import { NextResponse, type NextRequest } from 'next/server';

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (/^\/(en|ar)(\/|$)/.test(pathname)) return NextResponse.next();

  const prefersArabic = /^\s*ar\b/i.test(req.headers.get('accept-language') ?? '');
  // Behind a proxy such as Replit's, the public address is in these headers, not in req.url.
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? req.nextUrl.host;
  const scheme = req.headers.get('x-forwarded-proto')?.split(',')[0].trim() === 'https' ? 'https' : 'http';
  const path = `/${prefersArabic ? 'ar' : 'en'}${pathname === '/' ? '' : pathname}${req.nextUrl.search}`;
  return NextResponse.redirect(`${scheme}://${host}${path}`);
}

export const config = { matcher: ['/((?!_next|api|brand|.*\\.[a-zA-Z0-9]+$).*)'] };
