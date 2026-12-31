import { runDaily } from '@/lib/jobs';

export const dynamic = 'force-dynamic';
/** For a timer that calls this address once a day. Without one, visits to the site do the same. It says nothing about what was sent. */
export async function GET() {
  await runDaily().catch((e) => console.error('Reminders failed:', e instanceof Error ? e.message.slice(0, 200) : 'unknown error'));
  return new Response('ok', { headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' } });
}
