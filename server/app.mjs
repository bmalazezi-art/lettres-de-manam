// The website itself: pages, orders, payments, admin and digital letters.
// Used by dev.mjs (on your computer) and server.mjs (on the real server).
import { readFileSync, existsSync, statSync, mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { join, extname, normalize, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { priceOrder, loadShop } from './pricing.mjs';
import { payseraConfigured, paymentUrl, readCallback, payseraPublicKey } from './paysera.mjs';
import { applyPayseraCallback, centsOf } from './payments.mjs';
import { jobHandlers, clearHalfMade, newAccessKey, newGuestKey } from './deliver.mjs';
import { startWorker, enqueue } from './jobs.mjs';
import { handleAdmin } from './admin.mjs';
import { createAuth } from './auth.mjs';
import { handleCustomer } from './customer.mjs';
import { openDb, insertOrder, newOrderId, orderByRequestKey, transaction } from './db.mjs';
import { handleLettre } from './lettre.mjs';
import { publicPages } from '../build.mjs';
import { scheduleCleanup } from './cleanup.mjs';
import { handleWishes } from './wishes.mjs';
import { handlePromo, checkCode } from './promo.mjs';
import { handleSeen } from './stats.mjs';
import { bankDetails } from './bank.mjs';
import { siteUrl, orderUrl, isEmail } from './emails.mjs';
import { missingWords } from './wording.mjs';
import { clientIp, makeLimiter, readBody } from './net.mjs';
import * as log from './log.mjs';
export { loadEnv } from './env.mjs';

const orderLimit = makeLimiter(30, 60 * 60e3); // at most 30 orders an hour from one address
const emailLimit = makeLimiter(8, 60 * 60e3); // and 8 an hour for one email address, so nobody's inbox can be flooded

// Fields only the server may set. They can never come from the page.
const SERVER_FIELDS = ['id', 'status', 'paidAt', 'deliveredAt', 'shippedAt', 'paysera', 'files', 'lettreKey', 'lettreLink', 'lettreOff', 'lettrePhotos', 'photoFile', 'tracking', 'amountToPay', 'shippingCost', 'currency',
  'receivedAt', 'cleanedAt', 'keepForReprint', 'paidBy', 'payLater', 'wishKey', 'wishNames', 'wishUntil', 'wishUrl', 'wishClosedAt',
  'paymentStatus', 'pdfStatus', 'emailStatus', 'paymentRef', 'paymentTest', 'refundedAmount', 'refundedAt', 'filesAt', 'attention', 'accessKey', 'guestKey', 'requestKey', 'requestHash', 'printCounts'];
const refuse = (message, httpStatus = 400) => Object.assign(new Error(message), { httpStatus, forCustomer: true });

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
 * jobs: replacements for making files and sending emails (tests only). payseraKey: the same, for Paysera's public key.
 * htmlExtra: text added before </body> on every page (the live-reload script on your computer).
 */
export function createApp({ root, env, port, production = false, htmlExtra = '', onExtraRoute = null, jobs = {}, payseraKey = payseraPublicKey }) {
  const distDir = join(root, 'dist');
  const ordersDir = join(root, 'orders');
  openDb(root); // orders live in data/shop.db
  scheduleCleanup(root); // deletes personal wording on time, as the privacy policy promises
  // The site's own address, for link previews and Google: SITE_URL from .env, or the address the visitor used.
  const siteOf = (req) => (env.SITE_URL || `${String(req.headers['x-forwarded-proto'] || 'http').split(',')[0]}://${req.headers.host || 'localhost:' + port}`).replace(/\/$/, '');
  // Secure cookies whenever the shop's own address is https.
  const auth = createAuth({ env, secure: production && !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(env.SITE_URL || '') });
  clearHalfMade(root);
  const worker = startWorker(jobHandlers({ root, env: { ...env, PORT: String(port) }, ...jobs }));
  // PAYMENTS=off: the shop is open and takes orders, customers pay later (arranged by you). See DEPLOY.md.
  const paymentsOff = env.PAYMENTS === 'off';

  // MANAM photos: checked, then saved in orders/photos/ (private, never on GitHub).
  function takePhoto(order) {
    const raw = order.photo;
    delete order.photo;
    const needs = order.suiteId === 'manam' && (order.pieceIds || []).includes('invitation');
    if (!raw) { if (needs) throw refuse('Please add your photo'); return null; }
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(raw));
    if (!m) throw refuse('The photo must be a JPG, PNG or WebP image');
    const bytes = Buffer.from(m[2], 'base64');
    if (bytes.length > 6 * 1024 * 1024) throw refuse('The photo is too large');
    // The first bytes say what a file really is, whatever its name claims.
    const real = bytes[0] === 0xff && bytes[1] === 0xd8 ? 'jpg' : bytes.subarray(1, 4).toString() === 'PNG' ? 'png' : bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP' ? 'webp' : null;
    if (!real) throw refuse('The photo must be a JPG, PNG or WebP image');
    return { ext: real, bytes };
  }
  function savePhoto(id, photo) {
    const dir = join(ordersDir, 'photos');
    mkdirSync(dir, { recursive: true });
    const name = `${id}.${photo.ext}`;
    writeFileSync(join(dir, name), photo.bytes);
    return `photos/${name}`;
  }

  const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };

  // Checks what the page sent and works out everything that matters again on the server:
  // names of suite and pieces, price, discount and shipping. Returns the order, ready to save.
  function prepareOrder(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw refuse('Invalid order');
    const order = {};
    for (const [k, v] of Object.entries(input)) if (/^[A-Za-z][A-Za-z0-9]{0,40}$/.test(k) && !SERVER_FIELDS.includes(k)) order[k] = v;
    if (order.format !== 'digital') order.format = 'print';
    for (const [k, v] of Object.entries(order)) {
      if (k === 'photo') continue;
      if (typeof v === 'string' ? v.length > 60000 : Array.isArray(v) ? v.length > 60 || v.some((x) => typeof x !== 'string' || x.length > 300) : !['number', 'boolean'].includes(typeof v) && v !== null) throw refuse('Something in the order is too long or not readable: ' + k);
    }
    order.email = String(order.email || '').trim();
    if (!isEmail(order.email)) throw refuse('Please check your email address.');
    if (!String(order.fullName || '').trim()) throw refuse('Please write your name.');
    if (order.format === 'print' && !String(order.address || '').trim()) throw refuse('Please write your delivery address.');
    if (order.approvedPreview !== true) throw refuse('Please confirm that you have checked your preview.');
    const { catalog } = loadShop(join(root, 'src'));
    const suite = Object.hasOwn(catalog, order.suiteId) ? catalog[order.suiteId] : null;
    if (!suite) throw refuse('Unknown suite');
    if (!Object.hasOwn(suite.colours, order.colourId)) throw refuse('Please choose a colour');
    order.pieceIds = [...new Set(Array.isArray(order.pieceIds) ? order.pieceIds : [])];
    if (order.pieceIds.some((id) => !Object.hasOwn(suite.pieces, id))) throw refuse('Unknown piece');
    let need; try { need = missingWords(root, order); } catch (e) { throw refuse('We could not read your wording. Please check it, or write to us.'); }
    if (need) throw refuse(need);
    // What you print and post is what was paid for, so the names come from the catalogue, not from the page.
    order.suite = suite.name; order.colourway = suite.colours[order.colourId]; order.pieces = order.pieceIds.map((id) => suite.pieces[id]);
    // a welcome code: checked here, never trusted from the page
    let promoOff = 0;
    if (String(order.promoCode || '').trim()) {
      const c = checkCode(root, order.promoCode, order.email);
      if (!c.ok) throw refuse(c.error);
      order.promoCode = c.code; promoOff = c.percentOff;
    } else delete order.promoCode;
    let price; try { price = priceOrder(join(root, 'src'), order, promoOff); } catch (e) { throw refuse(e.message); }
    if (!(price.amountCents > 0)) throw refuse('This order has no price yet. Please write to us.');
    Object.assign(order, { submittedAt: new Date().toISOString(), quantity: price.quantity, guests: price.guests, printCounts: price.extraLines && price.extraLines.length ? price.extraLines.map((l) => l[0]) : undefined,
      amountToPay: price.total, shippingCost: price.shippingCost || 0, currency: price.currency });
    return order;
  }

  // What the page shows after ordering. Asking again for the same order gives the same answer.
  function orderAnswer(o, payOnline, bank) {
    const out = { ok: true, id: o.id, orderUrl: orderUrl(env, o).replace(/^https?:\/\/[^/]+/, '') };
    if (o.paymentStatus === 'paid' || o.paymentStatus === 'refunded') return out;
    if (payOnline) {
      const site = siteUrl(env);
      out.payUrl = paymentUrl(env, {
        orderId: o.id, amountCents: centsOf(o), currency: o.currency, email: o.email, fullName: o.fullName,
        acceptUrl: `${site}/thank-you.html?order=${o.id}`,
        cancelUrl: `${site}/order.html?cancelled=${o.id}&suite=${encodeURIComponent(o.suiteId || '')}`,
        callbackUrl: `${site}/api/paysera-callback`
      });
    } else if (bank) out.bank = { ...bank, amount: o.amountToPay, currency: o.currency, reference: o.id };
    else out.note = 'We will write to you within 24 hours about payment. We start preparing your order as soon as it is paid.';
    if (env.EMAIL === 'off') out.noEmail = true; // then the page must not promise a confirmation email
    return out;
  }

  async function handleOrder(req, res) {
    // Orders are saved in the database. With Paysera set up, the customer is then sent to pay.
    const payOnline = payseraConfigured(env) && !paymentsOff;
    // Without online payment, customers pay by bank transfer once the IBAN is filled in (src/shop-config.js).
    const bank = payOnline ? null : bankDetails(root);
    if (production && !payOnline && !bank && !paymentsOff) {
      log.error('order_refused_no_payment_method');
      return json(res, 503, { ok: false, error: 'Online ordering is paused for a moment. Please write to us and we will help you.' });
    }
    if (orderLimit(clientIp(req))) return json(res, 429, { ok: false, error: 'Too many orders from here. Please try again later.' });
    let savedPhoto = null;
    try {
      const text = await readBody(req, 9000000);
      let input; try { input = JSON.parse(text); } catch { throw refuse('Invalid order'); }
      // The page gives every order a random key of its own and repeats it when it sends the same order again
      // (a double click, a lost connection). One key is one order.
      const requestKey = /^[\w-]{16,64}$/.test(String(input && input.requestKey || '')) ? String(input.requestKey) : undefined;
      const requestHash = createHash('sha256').update(JSON.stringify({ ...input, submittedAt: undefined, requestKey: undefined })).digest('hex');
      const again = orderByRequestKey(requestKey);
      if (again) {
        if (again.requestHash !== requestHash) throw refuse('This order was already sent. Please reload the page to send a different one.', 409);
        return json(res, 200, orderAnswer(again, payOnline, bank));
      }
      const order = prepareOrder(input);
      if (emailLimit('mail:' + order.email.toLowerCase())) return json(res, 429, { ok: false, error: 'Too many orders with this email address. Please try again later, or write to us.' });
      const photo = takePhoto(order);
      let record;
      for (let n = 0; ; n++) {
        const id = newOrderId();
        record = { id, status: bank ? 'awaiting bank transfer' : 'awaiting payment', paymentStatus: 'pending', pdfStatus: order.suiteId === 'lettre' ? 'not_needed' : 'pending', emailStatus: 'pending',
          accessKey: newAccessKey(), guestKey: newGuestKey(), requestKey, requestHash, ...order };
        if (!payOnline) record.payLater = true;
        if (photo) { record.photoFile = savePhoto(id, photo); savedPhoto = join(ordersDir, record.photoFile); }
        try {
          // The order and its first emails are saved together, or not at all.
          transaction(() => {
            insertOrder(record);
            if (!payOnline) {
              if (bank) enqueue(id, 'email', 'bank-details', { by: 'order' }); // the bank details, copied to you
              else { enqueue(id, 'email', 'order-received', { by: 'order' }); enqueue(id, 'email', 'shop-new-order', { by: 'order' }); }
            }
          });
          break;
        } catch (e) {
          if (savedPhoto) { rmSync(savedPhoto, { force: true }); savedPhoto = null; }
          // The same order arrived twice at the same moment: answer with the one that was saved.
          const twin = orderByRequestKey(requestKey);
          if (twin) return json(res, 200, orderAnswer(twin, payOnline, bank));
          if (n >= 4 || !/UNIQUE/.test(e.message)) throw e; // otherwise the number was taken: try another
        }
      }
      savedPhoto = null;
      log.info('order_saved', { order: record.id, suite: record.suiteId, format: record.format, total: record.amountToPay, currency: record.currency, pay: payOnline ? 'paysera' : bank ? 'bank' : 'later' });
      json(res, 200, orderAnswer(record, payOnline, bank));
    } catch (e) {
      if (savedPhoto) rmSync(savedPhoto, { force: true });
      if (e.gone) return;
      if (e.forCustomer || e.httpStatus) { log.info('order_not_accepted', { reason: e.message }); return json(res, e.httpStatus || 400, { ok: false, error: e.message }); }
      log.error('order_not_saved', { error: e });
      json(res, 500, { ok: false, error: 'Your order could not be saved just now. Please try again in a moment.' });
    }
  }

  // Paysera calls this when something happens with a payment. Only this message, checked against Paysera's
  // signature, marks an online order as paid; the "thank you" page a customer returns to never does.
  // Paysera repeats the call until it gets exactly "OK". We say OK only once the news is safely saved.
  async function handlePayseraCallback(req, res) {
    const text = (code, body) => { res.writeHead(code, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }); res.end(body); };
    const params = req.method === 'POST' ? new URLSearchParams(await readBody(req, 40000)) : new URL(req.url, 'http://x').searchParams;
    const r = await readCallback(env, Object.fromEntries(params), payseraKey);
    if (r.refused) { log.warn('payment_message_refused', { reason: r.refused, ip: clientIp(req) }); return text(400, 'Refused'); }
    if (r.later) { log.warn('payment_message_postponed', { reason: 'public key unavailable' }); return text(503, 'Try again later'); }
    try { applyPayseraCallback(env, r.info); } catch (e) {
      if (!e.userError) throw e; // not saved: Paysera gets an error and tries again
      log.error('payment_message_problem', { order: r.info.orderId, error: e });
    }
    text(200, 'OK');
  }

  function serveRobots(req, res) {
    res.writeHead(200, { 'Content-Type': TYPES['.txt'] });
    res.end(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /lettre.html\nDisallow: /lettre-replies.html\nDisallow: /wishes.html\nDisallow: /thank-you.html\nDisallow: /my/\n\nSitemap: ${siteOf(req)}/sitemap.xml\n`);
  }

  function serveSitemap(req, res) {
    const site = siteOf(req);
    const pages = publicPages(readdirSync(join(root, 'src'))).sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)));
    const xml = pages.map((f) => `<url><loc>${site}/${f === 'index.html' ? '' : f}</loc><lastmod>${statSync(join(distDir, f)).mtime.toISOString().slice(0, 10)}</lastmod></url>`).join('\n');
    res.writeHead(200, { 'Content-Type': TYPES['.xml'] });
    res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xml}\n</urlset>\n`);
  }

  const isShopPage = (name) => /^[\w-]+\.html$/.test(name) && (publicPages([name]).length > 0 || name === 'thank-you.html') && existsSync(join(distDir, name));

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
      body = Buffer.from(body.toString().replaceAll('__SITE__', siteOf(req)).replace('</body>', () => htmlExtra + '</body>'));
    }
    // On the real server: pages are checked again each visit, pictures and styles are kept for a day.
    const cache = !production ? 'no-store' : type.startsWith('text/html') ? 'no-cache' : 'public, max-age=86400';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache, 'Content-Length': body.length });
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  const failed = (req, res, err) => {
    if (err && err.gone) return;
    const code = (err && err.httpStatus) || 500;
    if (code === 500) log.error('request_failed', { method: req.method, path: String(req.url).split('?')[0], error: err, at: String(err && err.stack || '').split('\n')[1] });
    if (!res.headersSent) { res.writeHead(code, { 'Content-Type': 'text/plain' }); res.end(code === 500 ? 'Something went wrong' : err.message); } else res.end();
  };

  function handler(req, res) {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
    try {
      let url;
      try { url = decodeURIComponent(req.url.split('?')[0]); new URL(req.url, 'http://x'); } catch { res.writeHead(400); res.end('Bad address'); return; }
      if (url.includes('\0')) { res.writeHead(400); res.end('Bad address'); return; }
      if (url.startsWith('/orders') || url.startsWith('/data') || url.includes('.env')) { res.writeHead(404); res.end(); return; }
      if (onExtraRoute && onExtraRoute(req, res, url)) return;
      if (handleAdmin(req, res, { env, root, auth })) return;
      if (handleCustomer(req, res, { root })) return;
      if (handleLettre(req, res, { root })) return;
      if (handleWishes(req, res, { root })) return;
      if (handlePromo(req, res, { root, env, site: siteOf(req) })) return;
      if (url === '/api/seen' && req.method === 'POST') return void handleSeen(root, req, res, isShopPage);
      if (url === '/api/order' && req.method === 'POST') return void handleOrder(req, res).catch((e) => failed(req, res, e));
      if (url === '/api/paysera-callback' && (req.method === 'POST' || req.method === 'GET')) return void handlePayseraCallback(req, res).catch((e) => failed(req, res, e));
      if (url === '/healthz') { transaction((db) => db.prepare('SELECT 1').get()); res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }); res.end('ok'); return; }
      if (url === '/robots.txt') return serveRobots(req, res);
      if (url === '/sitemap.xml') return serveSitemap(req, res);
      serveFile(req, res, url);
    } catch (err) { failed(req, res, err); }
  }
  // Takes no new work and finishes the job it is on (called when the server is stopped).
  handler.stop = () => worker.stop();
  return handler;
}
