// Email sign-ups and the welcome code.
// Couples leave their email, get the welcome code (on screen and by email) and can unsubscribe with one click.
// The code is checked here on the server, and can be used once per email address on a paid order.
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { openDb, listOrders } from './db.mjs';
import { clientIp, makeLimiter } from './net.mjs';
import * as log from './log.mjs';
import { loadShop } from './pricing.mjs';
import { sendMail, mailConfigured } from './mailer.mjs';

let sdb = null;
function subs(root) {
  if (sdb) return sdb;
  openDb(root);
  sdb = new DatabaseSync(join(root, 'data', 'shop.db'));
  sdb.exec(`PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS subscribers (
      email TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      source TEXT,
      token TEXT NOT NULL,
      unsubscribed_at TEXT
    );`);
  return sdb;
}
export function listSubscribers(root) {
  return subs(root).prepare('SELECT email, created_at, source, unsubscribed_at FROM subscribers ORDER BY created_at DESC').all();
}

const cleanEmail = (v) => String(v || '').trim().toLowerCase().slice(0, 160);
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const offerOf = (root) => { const o = (loadShop(join(root, 'src')).shop || {}).welcomeOffer; return o && o.active && o.code && o.percentOff > 0 ? o : null; };

// The discount a code gives, or an error. email is optional (checked again when the order is placed).
export function checkCode(root, code, email) {
  const offer = offerOf(root);
  const c = String(code || '').trim().toUpperCase();
  if (!c) return { ok: false, error: 'Please type your code.' };
  if (!offer || c !== String(offer.code).toUpperCase()) return { ok: false, error: 'This code is not valid.' };
  const e = cleanEmail(email);
  if (e && listOrders().some((o) => cleanEmail(o.email) === e && String(o.promoCode || '').toUpperCase() === c && (o.paymentStatus === 'paid' || o.paymentStatus === 'refunded')))
    return { ok: false, error: 'This code has already been used with this email address.' };
  return { ok: true, code: c, percentOff: offer.percentOff, label: offer.label || 'Welcome gift' };
}

const send = (res, code, body, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(type === 'application/json' ? JSON.stringify(body) : body); };
function readJson(req, done) {
  let b = ''; req.setEncoding('utf8'); req.on('data', (c) => { b += c; if (b.length > 4000) req.destroy(); });
  req.on('end', () => { try { done(JSON.parse(b || '{}')); } catch { done(null); } });
}
const codeLimit = makeLimiter(30, 10 * 60e3); // nobody can try codes by the hundred
const recent = new Map(); // a little protection against someone filling the list with a script

export function handlePromo(req, res, { root, env, site }) {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/code' && req.method === 'GET') {
    if (codeLimit(clientIp(req))) return send(res, 429, { ok: false, error: 'Too many tries. Please wait a few minutes.' }), true;
    send(res, 200, checkCode(root, url.searchParams.get('c'), url.searchParams.get('email')));
    return true;
  }
  if (url.pathname === '/api/subscribe' && req.method === 'POST') {
    readJson(req, async (d) => {
      const email = cleanEmail(d && d.email);
      if (!d || !isEmail(email)) return send(res, 400, { ok: false, error: 'Please check your email address.' });
      if (!d.consent) return send(res, 400, { ok: false, error: 'Please tick the box to receive our emails.' });
      const ip = clientIp(req);
      const now = Date.now(), hits = (recent.get(ip) || []).filter((t) => now - t < 3600e3);
      if (hits.length >= 8) return send(res, 429, { ok: false, error: 'Please try again later.' });
      recent.set(ip, [...hits, now]);
      const db = subs(root);
      const had = db.prepare('SELECT token, unsubscribed_at FROM subscribers WHERE email = ?').get(email);
      const token = had ? had.token : randomBytes(16).toString('hex');
      if (had) db.prepare('UPDATE subscribers SET unsubscribed_at = NULL WHERE email = ?').run(email);
      else db.prepare('INSERT INTO subscribers (email, created_at, source, token) VALUES (?, ?, ?, ?)').run(email, new Date().toISOString(), String(d.source || '').slice(0, 60), token);
      const offer = offerOf(root);
      const out = { ok: true };
      if (offer) Object.assign(out, { code: offer.code, percentOff: offer.percentOff });
      if (mailConfigured(env)) {
        out.emailed = true;
        const off = `${site}/api/unsubscribe?t=${token}`;
        const gift = offer ? `Your welcome gift: ${offer.percentOff}% off your first order with the code ${offer.code}.\nType it at checkout, next to your total.\n\n` : '';
        sendMail(env, {
          to: email,
          subject: offer ? `Bienvenue: your ${offer.percentOff}% welcome code` : 'Bienvenue chez Lettres de Manam',
          text: `Bienvenue,\n\nThank you for joining Lettres de Manam. We will write now and then with new suites, wedding planning ideas and the occasional offer. Never more than twice a month.\n\n${gift}Try your names on any suite: ${site}/#collections\n\nWith love,\nManam\n\nNo longer want these emails? Unsubscribe with one click: ${off}`,
        }).catch((e) => log.error('email_failed', { job: 'welcome', error: e }));
      }
      send(res, 200, out);
    });
    return true;
  }
  if (url.pathname === '/api/unsubscribe' && req.method === 'GET') {
    const t = String(url.searchParams.get('t') || '').replace(/[^a-f0-9]/g, '');
    const r = t ? subs(root).prepare('UPDATE subscribers SET unsubscribed_at = ? WHERE token = ? AND unsubscribed_at IS NULL').run(new Date().toISOString(), t) : { changes: 0 };
    send(res, 200, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Unsubscribed · Lettres de Manam</title>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F4EEE4;font-family:Georgia,serif;color:#3A2A24;text-align:center;padding:24px">
<div><p style="font-size:40px;margin:0 0 10px;font-style:italic">Au revoir</p><p>${r.changes ? 'You will not receive our emails any more.' : 'This email address is already unsubscribed.'}</p><p><a href="/" style="color:#6B1F2E">Back to Lettres de Manam</a></p></div></body>`, 'text/html');
    return true;
  }
  return false;
}
