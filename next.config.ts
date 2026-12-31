import type { NextConfig } from 'next';

const replitDev = process.env.REPLIT_DEV_DOMAIN;

const config: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  // These read their own files, so they are used as installed rather than bundled.
  serverExternalPackages: ['pdfkit', 'sharp'],
  allowedDevOrigins: replitDev ? [replitDev] : [],
  experimental: { serverActions: { allowedOrigins: [replitDev, process.env.SITE_URL?.replace(/^https?:\/\/|\/$/g, '')].filter((v): v is string => !!v) } },
  async redirects() {
    return [
      { source: '/admin', destination: '/staff', permanent: false },
      { source: '/:lang(en|ar)/admin', destination: '/:lang/staff', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          // Replit shows the preview inside its own page, so it must be allowed to frame the site.
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self' https://replit.com https://*.replit.com" },
        ],
      },
      // Signed-in pages are never stored or shown inside another page on the live site.
      ...['account', 'staff'].map((area) => ({
        source: `/:lang(en|ar)/${area}/:path*`,
        headers: [
          { key: 'Cache-Control', value: 'private, no-store' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          ...(process.env.NODE_ENV === 'production' ? [{ key: 'Content-Security-Policy', value: "frame-ancestors 'none'" }] : []),
        ],
      })),
    ];
  },
};
export default config;
