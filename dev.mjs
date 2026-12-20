// Local preview server. Rebuilds and refreshes the browser whenever a page or design changes.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, watch, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, publicPages } from './build.mjs';
import { readdirSync } from 'node:fs';
import { priceOrder } from './server/pricing.mjs';
import { payseraConfigured, paymentUrl, readCallback } from './server/paysera.mjs';
import { deliverOrder } from './server/deliver.mjs';
import { handleAdmin } from './server/admin.mjs';
import { openDb, saveOrder, getOrder } from './server/db.mjs';
import { handleLettre } from './server/lettre.mjs';
import { scheduleCleanup } from './server/cleanup.mjs';
import { handleWishes } from './server/wishes.mjs';
import { handlePromo, checkCode } from './server/promo.mjs';
import { countVisit } from './server/stats.mjs';
import { bankDetails, sendBankInstructions } from './server/bank.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const distDir = join(root, 'dist');
const ordersDir = join(root, 'orders');

// Private settings (Paysera password etc.) live in .env, which never goes on the website itself.
const env = { ...process.env };
if (existsSync(join(root, '.env'))) {
  for (const line of readFileSync(join(root, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
function readBody(req, done, limit = 200000) {
  let body = '';
  req.on('data', (c) => { body += c; if (body.length > limit) req.destroy(); });
  req.on('end', () => done(body));
}
openDb(root); // orders live in data/shop.db
scheduleCleanup(root); // deletes personal wording on time, as the privacy policy promises

// MANAM photos: checked, then saved in orders/photos/ (private, never on GitHub).
function takePhoto(order) {
  const raw = order.photo;
  delete order.photo;
  const needs = order.suiteId === 'manam' && (order.pieceIds || []).includes('invitation');
  if (!raw) { if (needs) throw new Error('Please add your photo'); return null; }
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(raw));
  if (!m) throw new Error('The photo must be a JPG, PNG or WebP image');
  const bytes = Buffer.from(m[2], 'base64');
  if (bytes.length > 6 * 1024 * 1024) throw new Error('The photo is too large');
  return { ext: m[1] === 'jpeg' ? 'jpg' : m[1], bytes };
}
function savePhoto(id, photo) {
  const dir = join(ordersDir, 'photos');
  mkdirSync(dir, { recursive: true });
  const name = `${id}.${photo.ext}`;
  writeFileSync(join(dir, name), photo.bytes);
  return `photos/${name}`;
}
const port = Number(process.env.PORT) || 4321;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
// The site's own address, for link previews and Google: SITE_URL from .env, or the address the visitor used.
const siteOf = (req) => (env.SITE_URL || `${String(req.headers['x-forwarded-proto'] || 'http').split(',')[0]}://${req.headers.host || 'localhost:' + port}`).replace(/\/$/, '');
const clients = new Set();
// Only the top page listens for changes: pages inside phone previews (iframes) would otherwise use up the browser's connections.
const reloadScript = `<script>if (window === top) new EventSource('/__reload').onmessage = () => location.reload();</script>`;

function rebuild() {
  try {
    build();
    for (const res of clients) res.write('data: reload\n\n');
    console.log(new Date().toLocaleTimeString(), 'updated');
  } catch (err) {
    console.error('Build failed:', err.message);
  }
}
rebuild();

let timer;
for (const dir of ['src', 'designs']) {
  watch(join(root, dir), { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(rebuild, 120); });
}

createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url.startsWith('/orders') || url.includes('.env')) { res.writeHead(404); res.end(); return; }
  if (handleAdmin(req, res, { env, root })) return;
  if (handleLettre(req, res, { root })) return;
  if (handleWishes(req, res, { root })) return;
  if (handlePromo(req, res, { root, env, site: siteOf(req) })) return;
  if (url === '/__reload') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (url === '/api/order' && req.method === 'POST') {
    // Orders are saved as files in orders/. With Paysera set up, the customer is then sent to pay.
    readBody(req, (body) => {
      try {
        const order = JSON.parse(body);
        // a welcome code: checked here, never trusted from the page
        let promoOff = 0;
        if (String(order.promoCode || '').trim()) {
          const c = checkCode(root, order.promoCode, order.email);
          if (!c.ok) throw new Error(c.error);
          order.promoCode = c.code; promoOff = c.percentOff;
        } else delete order.promoCode;
        const price = priceOrder(join(root, 'src'), order, promoOff);
        const photo = takePhoto(order);
        const id = 'LM-' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
        const bank = payseraConfigured(env) ? null : bankDetails(root);
        const record = { id, status: payseraConfigured(env) ? 'awaiting payment' : bank ? 'awaiting bank transfer' : 'received (payments not set up)', ...order, quantity: price.quantity, guests: price.guests, printCounts: price.extraLines && price.extraLines.length ? price.extraLines.map((l) => l[0]) : undefined, amountToPay: price.total, shippingCost: price.shippingCost || 0, currency: price.currency };
        if (photo) record.photoFile = savePhoto(id, photo);
        saveOrder(record);
        console.log(`New order: ${id} · ${order.suite} · ${price.currency} ${price.total} · ${order.fullName} <${order.email}>`);
        const out = { ok: true, id };
        if (bank) {
          out.bank = { ...bank, amount: price.total, currency: price.currency, reference: id };
          sendBankInstructions(env, record, bank).catch((e) => console.error(`${id}: payment email failed: ${e.message}`));
        }
        if (payseraConfigured(env)) {
          const site = env.SITE_URL || `http://localhost:${port}`;
          out.payUrl = paymentUrl(env, {
            orderId: id, amountCents: price.amountCents, currency: price.currency, email: order.email, fullName: order.fullName,
            acceptUrl: `${site}/thank-you.html?order=${id}`,
            cancelUrl: `${site}/order.html?cancelled=${id}&suite=${encodeURIComponent(order.suiteId || '')}`,
            callbackUrl: `${site}/api/paysera-callback`
          });
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(out));
      } catch (err) {
        console.error('Order refused:', err.message);
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
    }, 9000000);
    return;
  }
  if (url === '/api/paysera-callback') {
    // Paysera calls this when a payment goes through. Only this marks an order as paid.
    const handle = (params) => {
      const info = payseraConfigured(env) ? readCallback(env, params) : null;
      if (!info) { res.writeHead(400); res.end('Bad signature'); return; }
      const record = getOrder(String(info.orderid).replace(/[^\w-]/g, ''));
      if (record) {
        const paidCents = Number(info.payamount || info.amount);
        const dueCents = Math.round(record.amountToPay * 100);
        if (info.status === '1' && paidCents >= dueCents && (info.paycurrency || info.currency) === record.currency) {
          record.status = info.test === '1' ? 'paid (TEST payment)' : 'paid';
          record.paidAt = new Date().toISOString();
          console.log(`Payment received for ${record.id}${info.test === '1' ? ' (test)' : ''}`);
        } else if (info.status !== '1') {
          record.status = 'payment pending (Paysera status ' + info.status + ')';
        } else {
          record.status = 'CHECK: amount or currency does not match';
          console.error(`Payment for ${record.id} does not match the order. Check it in Paysera.`);
        }
        record.paysera = { status: info.status, amount: info.payamount || info.amount, currency: info.paycurrency || info.currency, test: info.test, requestid: info.requestid };
        saveOrder(record);
        if (record.status.startsWith('paid') && !record.deliveredAt) {
          // Make the files and email them, without making Paysera wait.
          deliverOrder(root, env, record.id)
            .then((r) => console.log(`${record.id}: ${r.status}`))
            .catch((e) => console.error(`${record.id}: delivery failed: ${e.message}`));
        }
      }
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('OK');
    };
    if (req.method === 'POST') readBody(req, (b) => handle(Object.fromEntries(new URLSearchParams(b))));
    else handle(Object.fromEntries(new URL(req.url, 'http://x').searchParams));
    return;
  }
  if (url === '/robots.txt') {
    res.writeHead(200, { 'Content-Type': types['.txt'] });
    res.end(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /lettre.html\nDisallow: /lettre-replies.html\nDisallow: /wishes.html\nDisallow: /thank-you.html\n\nSitemap: ${siteOf(req)}/sitemap.xml\n`);
    return;
  }
  if (url === '/sitemap.xml') {
    const site = siteOf(req);
    const pages = publicPages(readdirSync(join(root, 'src'))).sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)));
    const xml = pages.map((f) => `<url><loc>${site}/${f === 'index.html' ? '' : f}</loc><lastmod>${statSync(join(distDir, f)).mtime.toISOString().slice(0, 10)}</lastmod></url>`).join('\n');
    res.writeHead(200, { 'Content-Type': types['.xml'] });
    res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xml}\n</urlset>\n`);
    return;
  }
  let file = normalize(join(distDir, url === '/' ? 'index.html' : url));
  if (!file.startsWith(distDir)) { res.writeHead(403); res.end(); return; }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Page not found'); return; }
  const type = types[extname(file)] || 'application/octet-stream';
  let body = readFileSync(file);
  if (type.startsWith('text/html')) {
    const name = file.slice(distDir.length + 1);
    if (publicPages([name]).length || name === 'thank-you.html') countVisit(root, req, name === 'index.html' ? '/' : '/' + name);
  }
  if (type.startsWith('text/html')) body = body.toString().replaceAll('__SITE__', siteOf(req)).replace('</body>', reloadScript + '</body>');
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}).listen(port, () => {
  console.log(`\n  Lettres de Manam is running at  http://localhost:${port}\n  Leave this window open. Press Ctrl+C to stop.\n`);
});
