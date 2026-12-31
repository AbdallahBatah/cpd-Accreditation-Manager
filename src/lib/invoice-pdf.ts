import 'server-only';
import PDFDocument from 'pdfkit';
import { countryName, isCountry } from '@/content/countries';
import { addFaces, day, drawCode, MUTED, NAVY, RED, sealPng, write } from './certificate-pdf';
import { type Invoice, money, pence } from './money';
import { site } from './site';

/** One A4 page. `paid` is what has been received for this invoice so far. */
export async function invoicePdf(i: Invoice, paid: number) {
  const doc = new PDFDocument({ size: 'A4', margin: 0, info: { Title: i.number, Author: i.seller.name } });
  const chunks: Buffer[] = []; doc.on('data', (c: Buffer) => chunks.push(c));
  const finished = new Promise<Buffer>((ok, bad) => { doc.on('end', () => ok(Buffer.concat(chunks))); doc.on('error', bad); });
  addFaces(doc);
  const L = 50, R = 545, W = R - L, final = i.kind === 'final'; const total = pence(i.total);
  const say = (t: string, x: number, y: number, max: number, o: Partial<Parameters<typeof write>[4]> = {}) => write(doc, t, x, y, { size: 9.5, max, ...o });
  const rule = (y: number, wide = 0.6, color = NAVY) => doc.lineWidth(wide).strokeColor(color).moveTo(L, y).lineTo(R, y).stroke();
  doc.image(await sealPng(), L, 42, { width: 74 });
  say(final ? 'Invoice' : 'Proforma invoice', 250, 46, R - 250, { size: 25, weight: 700, right: true });
  say(i.number, 250, 82, R - 250, { size: 12, weight: 600, color: RED, right: true });
  say(`Issued on ${day(i.issuedOn)}`, 250, 100, R - 250, { color: MUTED, right: true });
  if (i.dueOn) say(`${final ? 'Payment due by' : 'Valid until'} ${day(i.dueOn)}`, 250, 114, R - 250, { color: MUTED, right: true });
  rule(136, 1.4);
  const party = (title: string, p: Invoice['seller'], x: number, extra: (string | false | undefined)[]) => {
    const max = W / 2 - 18; let y = say(title, x, 150, max, { size: 8.5, color: MUTED });
    y = say(p.name, x, y + 1, max, { size: 12, weight: 600, lines: 2 });
    for (const t of [p.address, ...extra, p.email, p.phone]) if (t) y = say(t, x, y + 1, max, { size: 9, lines: 3 });
    return y;
  };
  const a = party('From', i.seller, L, [i.seller.number && `Registered company ${i.seller.number}`, i.seller.vat && `VAT number ${i.seller.vat}`]);
  const b = party('Billed to', i.buyer, L + W / 2 + 9, [i.buyer.country && isCountry(i.buyer.country) && countryName(i.buyer.country, 'en'), i.buyer.number && `Registration number ${i.buyer.number}`, i.buyer.contact]);
  let y = Math.max(a, b, 236) + 16;
  say('Description', L, y, 300, { size: 8.5, color: MUTED }); say(`Amount (${i.currency})`, R - 130, y, 130, { size: 8.5, color: MUTED, right: true });
  y += 15; rule(y); y += 7;
  for (const line of i.lines) {
    const next = say(line.text, L, y, W - 150, { size: 10.5, lines: 2 }); say(money(pence(line.amount), '').trim(), R - 130, y, 130, { size: 10.5, right: true });
    y = next + 5; rule(y, 0.3, MUTED); y += 7;
  }
  const sum = (label: string, p: number, strong = false) => { y = Math.max(say(label, R - 290, y, 150, { size: strong ? 13 : 10.5, weight: strong ? 700 : 400, right: true }), say(money(p, i.currency), R - 130, y, 130, { size: strong ? 13 : 10.5, weight: strong ? 700 : 400, right: true })) + 3; };
  y += 3; sum('Total', total, true);
  if (final && paid > 0) { sum('Paid', paid); sum('Left to pay', Math.max(0, total - paid), true); }
  if (i.note) y = say(i.note, L, y + 10, W, { size: 9.5, lines: 4 });
  // The foot of the page never moves, whatever is above it.
  const foot = 668; rule(foot - 14, 0.6);
  if (i.seller.bank) { let at = say('How to pay', L, foot - 4, W - 130, { size: 10, weight: 600 }) + 1; for (const t of [...i.seller.bank.split('\n'), `Payment reference: ${i.number}`]) at = say(t, L, at, W - 130, { size: 8.8 }); }
  drawCode(doc, `${site.url}/en/invoice/${i.token}`, R - 92, foot, 92);
  say('Scan to check this invoice', R - 120, foot + 97, 120, { size: 7.5, color: MUTED, right: true });
  say(`${i.seller.name}. ${final ? 'Paying this invoice does not mean that a provider or an activity is accredited.' : 'This proforma is not a VAT invoice or a receipt. A final invoice follows.'}`, L, 798, W, { size: 8, color: MUTED });
  const mark = i.cancelledAt ? 'CANCELLED' : final && paid >= total ? 'PAID' : null;
  if (mark) { doc.save().rotate(-30, { origin: [297, 420] }).opacity(0.12); write(doc, mark, 60, 360, { size: 92, weight: 700, color: i.cancelledAt ? RED : NAVY, max: 520 }); doc.restore(); }
  doc.end();
  return finished;
}
