// The Wish Library online: guests who are far away (or shy) leave a wish from the QR code on the sign,
// or from a Digital Letter. Only the couple can read them, on their private page.
//   GET  /api/wishes?id=LM-…           the couple's names and the drawers, for the guest's page
//   POST /api/wishes                    a guest's wish
//   GET  /api/wishes/list?id=…&k=…      every wish, for the couple's private page (k is their key)
// Wishes are deleted twelve months after the wedding (server/cleanup.mjs).
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { openDb, orderByGuestKey } from './db.mjs';
import { clientIp, makeLimiter, makeMissLimiter } from './net.mjs';

export const DRAWERS = ['Wishes', 'Advice', 'Memories', 'For year one', 'For hard days', 'Open in ten years'];
const WISH_PIECES = ['wishcards', 'wishsign', 'wishdividers'];
export const hasWishLibrary = (o) => Boolean(o && (o.suiteId === 'lettre' || (o.pieceIds || []).some((p) => WISH_PIECES.includes(p))));
const DAY = 86400e3;

// Called when an order is delivered: gives it a key, and keeps the names and the closing date with it
// (so the library still works after the order's other wording has been deleted).
export function openWishLibrary(order, site, now = Date.now()) {
  if (!hasWishLibrary(order)) return null;
  if (!order.wishKey) order.wishKey = order.lettreKey || randomBytes(16).toString('hex');
  order.wishNames = [order.name1, order.name2].filter(Boolean).join(' & ').slice(0, 90);
  const wedding = /^\d{4}-\d{2}-\d{2}$/.test(order.weddingDate || '') ? Date.parse(order.weddingDate + 'T00:00:00Z') : NaN;
  const until = new Date(Number.isFinite(wedding) ? wedding : now + 183 * DAY);
  until.setUTCMonth(until.getUTCMonth() + 12);
  order.wishUntil = new Date(Math.max(until.getTime(), now + 90 * DAY)).toISOString().slice(0, 10);
  const base = (site || 'http://localhost:4321').replace(/\/$/, '');
  order.wishUrl = `${base}/wishes.html?id=${order.guestKey || order.id}`; // a random key, never the order number
  return { guests: order.wishUrl, couple: `${order.wishUrl}&k=${order.wishKey}` };
}

let wdb = null;
function wishes(root) {
  if (wdb) return wdb;
  openDb(root);
  wdb = new DatabaseSync(join(root, 'data', 'shop.db'));
  wdb.exec(`PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS wishes (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, created_at TEXT NOT NULL, name TEXT NOT NULL, drawer TEXT, wish TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS wishes_order ON wishes(order_id);`);
  return wdb;
}
export const wishCount = (root, id) => { try { return wishes(root).prepare('SELECT COUNT(*) AS n FROM wishes WHERE order_id = ?').get(id).n; } catch { return 0; } };

const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const cleanId = (v) => String(v || '').replace(/[^\w-]/g, '').slice(0, 40);
const same = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return x.length === y.length && x.length > 0 && timingSafeEqual(x, y); };
const send = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const tooMany = makeLimiter(15, 10 * 60e3);
const guesses = makeMissLimiter(30, 10 * 60e3); // links and keys that do not exist

export function handleWishes(req, res, { root }) {
  const u = new URL(req.url, 'http://x');
  if (!u.pathname.startsWith('/api/wishes')) return false;
  openDb(root);
  const ip = clientIp(req);
  if (guesses.blocked(ip)) return send(res, 429, { error: 'Too many tries. Please wait a few minutes.' }), true;
  const open = (id) => { const o = orderByGuestKey(cleanId(id)); const ok = o && o.paymentStatus !== 'refunded' && o.wishKey && o.wishUntil && Date.now() < Date.parse(o.wishUntil + 'T23:59:59Z'); if (!ok) guesses.miss(ip); return ok ? o : null; };

  if (u.pathname === '/api/wishes' && req.method === 'GET') {
    const o = open(u.searchParams.get('id'));
    if (!o) return send(res, 404, { error: 'This Wish Library is closed.' }), true;
    return send(res, 200, { names: o.wishNames || '', drawers: DRAWERS }), true;
  }
  if (u.pathname === '/api/wishes' && req.method === 'POST') {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (c) => { body += c; if (body.length > 6000) req.destroy(); });
    req.on('end', () => {
      try {
        const d = JSON.parse(body), o = open(d.id);
        if (!o) return send(res, 404, { error: 'This Wish Library is closed.' });
        if (tooMany(ip)) return send(res, 429, { error: 'Too many wishes from here. Please try again later.' });
        const name = clean(d.name, 80), wish = clean(d.wish, 800), drawer = DRAWERS.includes(d.drawer) ? d.drawer : DRAWERS[0];
        if (!name) return send(res, 400, { error: 'Please sign your wish.' });
        if (wish.length < 2) return send(res, 400, { error: 'Please write your wish.' });
        const db = wishes(root);
        if (db.prepare('SELECT COUNT(*) AS n FROM wishes WHERE order_id = ?').get(o.id).n >= 1500) return send(res, 400, { error: 'This library is full.' });
        db.prepare('INSERT INTO wishes (order_id, created_at, name, drawer, wish) VALUES (?,?,?,?,?)').run(o.id, new Date().toISOString(), name, drawer, wish);
        send(res, 200, { ok: true });
      } catch { send(res, 400, { error: 'Something went wrong.' }); }
    });
    return true;
  }
  if (u.pathname === '/api/wishes/list' && req.method === 'GET') {
    const o = open(u.searchParams.get('id'));
    if (!o || !same(u.searchParams.get('k'), o.wishKey)) return o && guesses.miss(ip), send(res, 404, { error: 'Not found' }), true;
    const rows = wishes(root).prepare('SELECT created_at, name, drawer, wish FROM wishes WHERE order_id = ? ORDER BY created_at').all(o.id);
    return send(res, 200, { names: o.wishNames || '', until: o.wishUntil, wishes: rows }), true;
  }
  return send(res, 404, { error: 'Not found' }), true;
}
