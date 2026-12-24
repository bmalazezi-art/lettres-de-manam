// The website itself: pages, orders, payments, admin and digital letters.
// Used by dev.mjs (on your computer) and server.mjs (on the real server).
import { readFileSync, existsSync, statSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { join, extname, normalize, sep } from 'node:path';
import { priceOrder } from './pricing.mjs';
import { payseraConfigured, paymentUrl, readCallback } from './paysera.mjs';
import { deliverOrder } from './deliver.mjs';
import { handleAdmin } from './admin.mjs';
import { openDb, saveOrder, getOrder } from './db.mjs';
import { handleLettre } from './lettre.mjs';
import { sendMail } from './mailer.mjs';
import { publicPages } from '../build.mjs';
import { scheduleCleanup } from './cleanup.mjs';
import { handleWishes } from './wishes.mjs';
import { handlePromo, checkCode } from './promo.mjs';
import { countVisit } from './stats.mjs';
import { bankDetails, sendBankInstructions } from './bank.mjs';
import { clientIp, makeLimiter } from './net.mjs';

const orderLimit = makeLimiter(30, 60 * 60e3); // at most 30 orders an hour from one address

// Private settings (Paysera password etc.) live in .env, which never goes on the website itself.
export function loadEnv(root) {
  const env = { ...process.env };
  if (existsSync(join(root, '.env'))) {
    for (const line of readFileSync(join(root, '.env'), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !(m[1] in process.env)) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return env;
}

function readBody(req, done, limit = 200000) {
  let body = '';
  let size = 0;
  req.on('data', (c) => { size += c.length; if (size > limit) { req.destroy(); return; } body += c; });
  req.on('end', () => done(body));
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8'
};

// Sent with every answer. frame-ancestors keeps other sites from showing the shop inside a frame.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Content-Security-Policy': "frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};

/**
 * Returns the request handler.
 * production: true on the real server. Then orders are refused until Paysera is set up,
 * test payments are refused once PAYSERA_TEST=0, and pages may be cached by browsers.
 * htmlExtra: text added before </body> on every page (the live-reload script on your computer).
 */
export function createApp({ root, env, port, production = false, htmlExtra = '', onExtraRoute = null }) {
  const distDir = join(root, 'dist');
  const ordersDir = join(root, 'orders');
  openDb(root); // orders live in data/shop.db
  scheduleCleanup(root); // deletes personal wording on time, as the privacy policy promises
  // The site's own address, for link previews and Google: SITE_URL from .env, or the address the visitor used.
  const siteOf = (req) => (env.SITE_URL || `${String(req.headers['x-forwarded-proto'] || 'http').split(',')[0]}://${req.headers.host || 'localhost:' + port}`).replace(/\/$/, '');
  const delivering = new Set(); // orders whose files are being made right now
  // PAYMENTS=off: the shop is open and takes orders, customers pay later (arranged by you). See DEPLOY.md.
  const paymentsOff = env.PAYMENTS === 'off';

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

  function startDelivery(id) {
    if (delivering.has(id)) return;
    delivering.add(id);
    deliverOrder(root, env, id)
      .then((r) => console.log(`${id}: ${r.status}`))
      .catch((e) => console.error(`${id}: delivery failed: ${e.message}`))
      .finally(() => delivering.delete(id));
  }

  // Emails sent when an order arrives and the customer pays later (PAYMENTS=off).
  async function announceOrder(o) {
    const fmt = (n) => `${o.currency === 'EUR' ? '€' : o.currency + ' '}${Number(n).toFixed(2)}`;
    const money = fmt(o.amountToPay);
    const names = [o.name1, o.name2].filter(Boolean).join(' & ');
    const site = (env.SITE_URL || `http://localhost:${port}`).replace(/\/$/, '');
    const customer = await sendMail(env, {
      to: o.email,
      subject: `We received your order ${o.id} · Lettres de Manam`,
      text: [
        `Dear ${o.fullName || 'friend'},`,
        '',
        `Thank you for your order${names ? ` for ${names}` : ''}. We have received it with exactly the wording you approved.`,
        '',
        `Order number: ${o.id}`,
        `Suite: ${o.suite || '—'}${o.colourway ? ' · ' + o.colourway : ''}`,
        `Total: ${money}${o.shippingCost ? ` (including ${fmt(o.shippingCost)} shipping)` : ''}`,
        '',
        'We will write to you within 24 hours about payment. We start preparing your order as soon as it is paid.',
        '',
        'If anything needs changing, simply reply to this email.',
        '',
        'With love,',
        'Lettres de Manam'
      ].join('\n')
    });
    const shop = env.SHOP_EMAIL ? await sendMail(env, {
      to: env.SHOP_EMAIL,
      replyTo: o.email,
      subject: `New order to be paid · ${o.id} · ${money} · ${o.fullName || ''}`,
      text: [
        `New order ${o.id}. The customer has NOT paid yet: arrange the payment with them (reply to this email to write to them).`,
        '',
        `Customer: ${o.fullName || '—'} · ${o.email || '—'} · ${o.phone || 'no phone'}`,
        `Country: ${o.country || '—'}`,
        `Suite: ${o.suite || '—'}${o.colourway ? ' · ' + o.colourway : ''} · ${o.format === 'digital' ? 'digital' : 'printed'}`,
        `Pieces: ${(o.pieces || []).join(', ') || '—'}`,
        `Quantity: ${o.quantity || '—'}`,
        `Total: ${money}`,
        '',
        `Everything they wrote: ${site}/admin/order/${o.id}`,
        '',
        'When they have paid: open the order in /admin, set it to "paid" and press "Make the files".'
      ].join('\n')
    }) : { sent: false, reason: 'SHOP_EMAIL not set' };
    if (!customer.sent || !shop.sent) console.error(`${o.id}: order emails: customer ${customer.sent ? 'sent' : 'NOT sent (' + customer.reason + ')'}, shop ${shop.sent ? 'sent' : 'NOT sent (' + shop.reason + ')'}`);
  }

  const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };

  function handleOrder(req, res) {
    // Orders are saved in the database. With Paysera set up, the customer is then sent to pay.
    const payOnline = payseraConfigured(env) && !paymentsOff;
    // Without online payment, customers pay by bank transfer once the IBAN is filled in (src/shop-config.js).
    const bank = payOnline ? null : bankDetails(root);
    if (production && !payOnline && !bank && !paymentsOff) {
      console.error('Order refused: neither Paysera nor a bank account is set up, so the customer could not pay.');
      return json(res, 503, { ok: false, error: 'Online ordering is paused for a moment. Please write to us and we will help you.' });
    }
    if (orderLimit(clientIp(req))) return json(res, 429, { ok: false, error: 'Too many orders from here. Please try again later.' });
    readBody(req, (body) => {
      try {
        const order = JSON.parse(body);
        if (!order || typeof order !== 'object' || Array.isArray(order)) throw new Error('Invalid order');
        // Fields the server sets itself can never come from the page.
        for (const k of ['id', 'status', 'paidAt', 'deliveredAt', 'shippedAt', 'paysera', 'files', 'lettreKey', 'lettreLink', 'lettreOff', 'lettrePhotos', 'photoFile', 'tracking', 'amountToPay', 'shippingCost', 'currency',
          'receivedAt', 'cleanedAt', 'keepForReprint', 'paidBy', 'payLater', 'wishKey', 'wishNames', 'wishUntil', 'wishUrl', 'wishClosedAt']) delete order[k];
        order.submittedAt = new Date().toISOString();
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
        const record = { id, status: bank ? 'awaiting bank transfer' : payOnline || paymentsOff ? 'awaiting payment' : 'received (payments not set up)', ...order, quantity: price.quantity, guests: price.guests, printCounts: price.extraLines && price.extraLines.length ? price.extraLines.map((l) => l[0]) : undefined, amountToPay: price.total, shippingCost: price.shippingCost || 0, currency: price.currency };
        if (!payOnline) record.payLater = true;
        if (photo) record.photoFile = savePhoto(id, photo);
        saveOrder(record);
        console.log(`New order: ${id} · ${order.suite} · ${price.currency} ${price.total} · ${order.fullName} <${order.email}>${payOnline ? '' : ' · to be paid later'}`);
        const out = { ok: true, id };
        if (bank) {
          // The page and an email (copied to you) show the account to pay to.
          out.bank = { ...bank, amount: price.total, currency: price.currency, reference: id };
          sendBankInstructions(env, record, bank).catch((e) => console.error(`${id}: payment email failed: ${e.message}`));
        } else if (!payOnline) {
          // No online payment yet: the customer gets a confirmation and you get the order by email.
          // You arrange the payment with them, then in /admin set the order to "paid" and press "Make the files".
          out.note = 'We will write to you within 24 hours about payment. We start preparing your order as soon as it is paid.';
          announceOrder(record).catch((e) => console.error(`${id}: order emails failed: ${e.message}`));
        }
        if (payOnline) {
          const site = (env.SITE_URL || `http://localhost:${port}`).replace(/\/$/, '');
          out.payUrl = paymentUrl(env, {
            orderId: id, amountCents: price.amountCents, currency: price.currency, email: order.email, fullName: order.fullName,
            acceptUrl: `${site}/thank-you.html?order=${id}`,
            cancelUrl: `${site}/order.html?cancelled=${id}&suite=${encodeURIComponent(order.suiteId || '')}`,
            callbackUrl: `${site}/api/paysera-callback`
          });
        }
        json(res, 200, out);
      } catch (err) {
        console.error('Order refused:', err.message);
        json(res, 400, { ok: false, error: err.message });
      }
    }, 9000000);
  }

  function handlePayseraCallback(req, res) {
    // Paysera calls this when a payment goes through. Only this marks an order as paid.
    // Paysera repeats the call until it gets "OK", so the same payment can arrive more than once.
    const handle = (params) => {
      const info = payseraConfigured(env) ? readCallback(env, params) : null;
      if (!info) { res.writeHead(400); res.end('Bad signature'); return; }
      const record = getOrder(String(info.orderid).replace(/[^\w-]/g, ''));
      const ok = () => { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('OK'); };
      if (!record) return ok();
      if (record.paidAt) {
        // Already paid: never move the order back (e.g. from "shipped" to "paid") or deliver it twice.
        if (!record.deliveredAt && record.status.startsWith('paid')) startDelivery(record.id);
        return ok();
      }
      const isTest = info.test === '1';
      const paidCents = Number(info.payamount || info.amount);
      const dueCents = Math.round(record.amountToPay * 100);
      if (isTest && env.PAYSERA_TEST === '0') {
        // Live shop: a test payment is not real money, so the order is not paid.
        record.status = 'CHECK: test payment on the live shop (no money received)';
        console.error(`Test payment refused for ${record.id}: PAYSERA_TEST=0`);
      } else if (info.status === '1' && paidCents >= dueCents && (info.paycurrency || info.currency) === record.currency) {
        record.status = isTest ? 'paid (TEST payment)' : 'paid';
        record.paidAt = new Date().toISOString();
        console.log(`Payment received for ${record.id}${isTest ? ' (test)' : ''}`);
      } else if (info.status !== '1') {
        record.status = 'payment pending (Paysera status ' + info.status + ')';
      } else {
        record.status = 'CHECK: amount or currency does not match';
        console.error(`Payment for ${record.id} does not match the order. Check it in Paysera.`);
      }
      record.paysera = { status: info.status, amount: info.payamount || info.amount, currency: info.paycurrency || info.currency, test: info.test, requestid: info.requestid };
      saveOrder(record);
      // Make the files and email them, without making Paysera wait.
      if (record.status.startsWith('paid') && !record.deliveredAt) startDelivery(record.id);
      ok();
    };
    if (req.method === 'POST') readBody(req, (b) => handle(Object.fromEntries(new URLSearchParams(b))), 20000);
    else handle(Object.fromEntries(new URL(req.url, 'http://x').searchParams));
  }

  function serveRobots(req, res) {
    res.writeHead(200, { 'Content-Type': TYPES['.txt'] });
    res.end(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /lettre.html\nDisallow: /lettre-replies.html\nDisallow: /wishes.html\nDisallow: /thank-you.html\n\nSitemap: ${siteOf(req)}/sitemap.xml\n`);
  }

  function serveSitemap(req, res) {
    const site = siteOf(req);
    const pages = publicPages(readdirSync(join(root, 'src'))).sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)));
    const xml = pages.map((f) => `<url><loc>${site}/${f === 'index.html' ? '' : f}</loc><lastmod>${statSync(join(distDir, f)).mtime.toISOString().slice(0, 10)}</lastmod></url>`).join('\n');
    res.writeHead(200, { 'Content-Type': TYPES['.xml'] });
    res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xml}\n</urlset>\n`);
  }

  function serveFile(req, res, url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); res.end(); return; }
    let file = normalize(join(distDir, url === '/' ? 'index.html' : url));
    if (file !== distDir && !file.startsWith(distDir + sep)) { res.writeHead(403); res.end(); return; }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file) || !statSync(file).isFile()) {
      const notFound = join(distDir, '404.html');
      res.writeHead(404, { 'Content-Type': existsSync(notFound) ? 'text/html; charset=utf-8' : 'text/plain' });
      res.end(existsSync(notFound) ? readFileSync(notFound) : 'Page not found');
      return;
    }
    const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
    let body = readFileSync(file);
    if (type.startsWith('text/html')) {
      const name = file.slice(distDir.length + 1);
      if (req.method === 'GET' && (publicPages([name]).length || name === 'thank-you.html')) countVisit(root, req, name === 'index.html' ? '/' : '/' + name);
      body = Buffer.from(body.toString().replaceAll('__SITE__', siteOf(req)).replace('</body>', () => htmlExtra + '</body>'));
    }
    // On the real server: pages are checked again each visit, pictures and styles are kept for a day.
    const cache = !production ? 'no-store' : type.startsWith('text/html') ? 'no-cache' : 'public, max-age=86400';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache, 'Content-Length': body.length });
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  return function handler(req, res) {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
    try {
      let url;
      try { url = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); res.end('Bad address'); return; }
      if (url.includes('\0')) { res.writeHead(400); res.end('Bad address'); return; }
      if (url.startsWith('/orders') || url.startsWith('/data') || url.includes('.env')) { res.writeHead(404); res.end(); return; }
      if (onExtraRoute && onExtraRoute(req, res, url)) return;
      if (handleAdmin(req, res, { env, root })) return;
      if (handleLettre(req, res, { root })) return;
      if (handleWishes(req, res, { root })) return;
      if (handlePromo(req, res, { root, env, site: siteOf(req) })) return;
      if (url === '/api/order' && req.method === 'POST') return handleOrder(req, res);
      if (url === '/api/paysera-callback') return handlePayseraCallback(req, res);
      if (url === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }); res.end('ok'); return; }
      if (url === '/robots.txt') return serveRobots(req, res);
      if (url === '/sitemap.xml') return serveSitemap(req, res);
      serveFile(req, res, url);
    } catch (err) {
      console.error('Request failed:', req.method, req.url, err && err.stack || err);
      if (!res.headersSent) { res.writeHead(500, { 'Content-Type': 'text/plain' }); res.end('Something went wrong'); } else res.end();
    }
  };
}
