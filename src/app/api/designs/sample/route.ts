import { sampleDesign } from '@/content/designs';
export const dynamic = 'force-static';
export const GET = () => new Response(sampleDesign, { headers: { 'content-type': 'text/plain; charset=utf-8', 'content-disposition': 'attachment; filename="icpd-certificate-design.html"', 'x-content-type-options': 'nosniff' } });
