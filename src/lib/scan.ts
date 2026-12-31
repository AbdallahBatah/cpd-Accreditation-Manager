import 'server-only';
import { connect } from 'node:net';

/** Address of a ClamAV service as host:port. Without it, files are stored but nobody can open them. */
const address = () => /^([\w.-]+):(\d+)$/.exec(process.env.CLAMAV_ADDRESS ?? '');
export const scanReady = () => !!address();

/** Asks ClamAV about one file. Returns "pending" when there is no clear answer, never "clean" by default. */
export function scanFile(data: Buffer): Promise<'clean' | 'infected' | 'pending'> {
  const a = address();
  if (!a) return Promise.resolve('pending');
  return new Promise((resolve) => {
    let reply = '';
    const socket = connect({ host: a[1], port: Number(a[2]) });
    const end = (r: 'clean' | 'infected' | 'pending') => { socket.destroy(); resolve(r); };
    socket.setTimeout(30_000, () => end('pending'));
    socket.on('error', (e) => { console.error('The file checker did not answer:', e.message); end('pending'); });
    socket.on('data', (d) => { reply += d; });
    socket.on('close', () => end(/^stream: OK\0?\s*$/.test(reply) ? 'clean' : /FOUND\0?\s*$/.test(reply) ? 'infected' : 'pending'));
    socket.on('connect', () => {
      socket.write('zINSTREAM\0');
      for (let i = 0; i < data.length; i += 65_536) {
        const part = data.subarray(i, i + 65_536); const size = Buffer.alloc(4); size.writeUInt32BE(part.length);
        socket.write(size); socket.write(part);
      }
      socket.write(Buffer.alloc(4));
    });
  });
}
