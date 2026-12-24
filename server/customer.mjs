// A customer's own page for their order:  /my/<their private key>
// The key is 256 random bits, given once after ordering and in their emails. The order number opens nothing.
// Digital files can be downloaded here, and only once the order is paid. Print files are only for you, in /admin.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { orderByAccessKey } from './db.mjs';
import { clientIp, makeMissLimiter } from './net.mjs';
import { filesDir, money } from './emails.mjs';
import { bankDetails } from './bank.mjs';
import { isLettre } from './lettre.mjs';

const guesses = makeMissLimiter(20, 10 * 60e3);
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const PRIVATE = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow' };

export const mayDownload = (o) => o.format === 'digital' && o.paymentStatus === 'paid' && !o.cleanedAt && (o.files || []).length > 0;

function page(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${esc(title)} · Lettres de Manam</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=EB+Garamond:ital,wght@0,400;0,500;1,400&family=Monsieur+La+Doulaise&family=Pinyon+Script&display=swap">
<link rel="stylesheet" href="/styles.css"></head><body>
<header class="wrap site-header"><a href="/" class="logo"><b>LETTRES DE MANAM</b><small>PARIS · LONDON</small></a></header>
<main class="wrap"><section class="thanks" style="margin-block:40px 90px">${body}
<p class="muted" style="font-size:16px">A question? Write to <a href="mailto:lettresdemanam@gmail.com">lettresdemanam@gmail.com</a> and mention your order number.</p></section></main></body></html>`;
}

function steps(o) {
  if (o.paymentStatus === 'refunded') return 'This order was refunded.';
  if (o.status === 'cancelled') return 'This order was cancelled.';
  if (o.cleanedAt) return 'This order is complete. Its wording and files were deleted, as our privacy policy promises.';
  if (o.paymentStatus !== 'paid') return o.payLater ? 'We are waiting for your payment. We begin as soon as it arrives.' : 'Your payment is not confirmed yet. If you have just paid, please look again in a few minutes.';
  if (isLettre(o)) return o.lettreKey ? 'Your letter is ready.' : 'Your payment has arrived. We are preparing your letter.';
  if (o.format === 'digital') return mayDownload(o) ? 'Your files are ready.' : 'Your payment has arrived. We are making your files; this takes a few minutes. You also get them by email.';
  if (/^shipped/.test(o.status)) return `Your invitations are on their way.${o.tracking ? ' Tracking number: ' + o.tracking : ''}`;
  if (/^(delivered|completed)/.test(o.status)) return 'Your invitations have been delivered.';
  return 'Your payment has arrived. We are preparing your invitations.';
}

function orderPage(root, key, o) {
  const row = (a, b) => (b ? `<div class="pay-row"><span>${a}</span><b>${esc(b)}</b></div>` : '');
  const bank = o.payLater && o.paymentStatus !== 'paid' && o.paymentStatus !== 'refunded' && o.status !== 'cancelled' && !o.cleanedAt ? bankDetails(root) : null;
  return page('Your order', `<p class="script" style="margin:0;font-size:56px;color:var(--bordeaux)">Merci</p><h2>Your order ${esc(o.id)}</h2><p class="muted">${esc(steps(o))}</p>
  <div class="pay-box" style="width:100%">${row('Suite', [o.suite, o.colourway].filter(Boolean).join(' · '))}${row('Pieces', (o.pieces || []).join(', '))}${row('Total', money(o.amountToPay, o.currency))}${row('Payment', { pending: 'Not received yet', failed: 'Not received yet', paid: 'Received', refunded: 'Refunded' }[o.paymentStatus])}</div>
  ${bank ? `<div class="pay-box" style="width:100%"><h3>Please pay by bank transfer</h3>${row('Account holder', bank.accountHolder)}${row('IBAN', bank.iban)}${row('BIC / SWIFT', bank.bic)}${row('Bank', bank.bankName)}${row('Reference', o.id)}</div>` : ''}
  ${mayDownload(o) ? `<div class="pay-box" style="width:100%"><h3>Your files</h3>${o.files.map((f) => `<div class="pay-row"><a href="/my/${esc(key)}/${encodeURIComponent(f.file)}">${esc(f.file.replace(/-/g, ' '))}</a></div>`).join('')}</div>` : ''}
  ${isLettre(o) && o.lettreKey && o.paymentStatus === 'paid' && !o.lettreOff ? `<a class="btn btn-dark" href="${esc(o.lettreLink)}" target="_blank" rel="noopener">OPEN YOUR LETTER</a>` : ''}`);
}

export function handleCustomer(req, res, { root }) {
  const path = req.url.split('?')[0];
  if (!/^\/my(\/|$)/.test(path)) return false;
  const send = (code, html) => { res.writeHead(code, { ...PRIVATE, 'Content-Type': 'text/html; charset=utf-8' }); res.end(req.method === 'HEAD' ? undefined : html); return true; };
  // The same answer for a wrong key, a wrong file and an order that is not paid: it tells a stranger nothing.
  const none = () => send(404, page('Not found', '<h2>This link does not work</h2><p class="muted">Please use the full link from your email.</p>'));
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, page('Not possible', '<h2>Not possible</h2>'));
  const ip = clientIp(req);
  if (guesses.blocked(ip)) return send(429, page('Please wait', '<h2>Too many tries</h2><p class="muted">Please wait a few minutes.</p>'));
  const [, , key, name, ...more] = path.split('/');
  const o = /^[\w-]{43}$/.test(key || '') ? orderByAccessKey(key) : null;
  if (!o) { guesses.miss(ip); return none(); }
  if (!name) return send(200, orderPage(root, key, o));
  let wanted; try { wanted = decodeURIComponent(name); } catch { return none(); }
  // Only the exact names saved with this order: nothing from the address is ever used to build a path.
  const f = !more.length && mayDownload(o) ? o.files.find((x) => x.file === wanted) : null;
  const file = f ? join(filesDir(root, o.id), f.file) : '';
  if (!file || !existsSync(file)) return none();
  res.writeHead(200, { ...PRIVATE, 'Content-Type': file.endsWith('.pdf') ? 'application/pdf' : file.endsWith('.png') ? 'image/png' : 'application/octet-stream', 'Content-Length': statSync(file).size, 'Content-Disposition': `attachment; filename="${f.file.replace(/[^\w.-]/g, '_')}"` });
  if (req.method === 'HEAD') { res.end(); return true; }
  createReadStream(file).on('error', () => res.destroy()).pipe(res);
  return true;
}
