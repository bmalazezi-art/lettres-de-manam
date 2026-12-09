// Digital "opening letter" invitations.
//   GET  /api/lettre?id=LM-…            the couple's wording, for the invitation link (only once the order is delivered)
//   POST /api/lettre/rsvp               a guest's reply
//   GET  /api/lettre/replies?id=…&k=…   the replies, for the couple's private page (k is their secret key)
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { openDb, getOrder } from './db.mjs';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

export const LETTRE_SUITE = 'lettre';
export const isLettre = (order) => order && order.suiteId === LETTRE_SUITE;
export const newLettreKey = () => randomBytes(16).toString('hex');

let rdb = null;
function replies(root) {
  if (rdb) return rdb;
  openDb(root);
  rdb = new DatabaseSync(join(root, 'data', 'shop.db'));
  rdb.exec(`PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS rsvps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      name TEXT NOT NULL,
      attending INTEGER NOT NULL,
      guests INTEGER,
      diet TEXT, song TEXT, note TEXT
    );
    CREATE INDEX IF NOT EXISTS rsvps_order ON rsvps(order_id);`);
  return rdb;
}

const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const cleanId = (v) => String(v || '').replace(/[^\w-]/g, '').slice(0, 40);

// The wording the invitation shows. Only what guests should see: no email, phone or prices.
export function publicLetter(order) {
  const pick = (k, n) => clean(order[k], n);
  const multi = (k, n) => String(order[k] || '').split('\n').map((l) => clean(l, n)).filter(Boolean).slice(0, 8).join('\n');
  return {
    design: String((order.pieceIds || [])[0] || 'l_bordeaux').replace(/^l_/, ''),
    w: {
      name1: pick('name1', 40), name2: pick('name2', 40), date: pick('weddingDate', 10), time: pick('weddingTime', 5),
      venue: pick('ceremony', 80), town: pick('town', 80), address: pick('venueAddress', 160), hosts: pick('hosts', 90),
      rsvpBy: pick('rsvpBy', 10), programme: multi('programme', 140), story: multi('story', 320), details: multi('details', 420),
    },
  };
}

function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
const keyMatches = (a, b) => {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
};
// a small limit per address, so nobody can flood a couple's replies
const recent = new Map();
function tooMany(ip) {
  const now = Date.now(), list = (recent.get(ip) || []).filter((t) => now - t < 10 * 60e3);
  list.push(now); recent.set(ip, list);
  return list.length > 20;
}

export function handleLettre(req, res, { root }) {
  const u = new URL(req.url, 'http://x');
  if (!u.pathname.startsWith('/api/lettre')) return false;
  openDb(root);
  const live = (id) => { const o = getOrder(cleanId(id)); return isLettre(o) && o.lettreKey && !o.lettreOff ? o : null; };

  if (u.pathname === '/api/lettre' && req.method === 'GET') {
    const o = live(u.searchParams.get('id'));
    if (!o) return send(res, 404, { error: 'Not found' }), true;
    return send(res, 200, publicLetter(o)), true;
  }

  if (u.pathname === '/api/lettre/rsvp' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 8000) req.destroy(); });
    req.on('end', () => {
      try {
        const d = JSON.parse(body);
        const o = live(d.id);
        if (!o) return send(res, 404, { error: 'This invitation is not active.' });
        if (tooMany(req.socket.remoteAddress || '')) return send(res, 429, { error: 'Too many replies from here.' });
        const name = clean(d.name, 80);
        if (!name) return send(res, 400, { error: 'Please write your name.' });
        if (d.come !== 'yes' && d.come !== 'no') return send(res, 400, { error: 'Please let us know if you can come.' });
        const db = replies(root);
        if (db.prepare('SELECT COUNT(*) AS n FROM rsvps WHERE order_id = ?').get(o.id).n >= 1500) return send(res, 400, { error: 'This invitation has no more room for replies.' });
        db.prepare('INSERT INTO rsvps (order_id, created_at, name, attending, guests, diet, song, note) VALUES (?,?,?,?,?,?,?,?)')
          .run(o.id, new Date().toISOString(), name, d.come === 'yes' ? 1 : 0, Math.max(1, Math.min(10, Number(d.guests) || 1)), clean(d.diet, 200), clean(d.song, 120), clean(d.note, 600));
        send(res, 200, { ok: true });
      } catch {
        send(res, 400, { error: 'Something went wrong.' });
      }
    });
    return true;
  }

  if (u.pathname === '/api/lettre/replies' && req.method === 'GET') {
    const o = live(u.searchParams.get('id'));
    if (!o || !keyMatches(u.searchParams.get('k'), o.lettreKey)) return send(res, 404, { error: 'Not found' }), true;
    const rows = replies(root).prepare('SELECT created_at, name, attending, guests, diet, song, note FROM rsvps WHERE order_id = ? ORDER BY created_at DESC').all(o.id);
    return send(res, 200, { names: [o.name1, o.name2].filter(Boolean).join(' & '), date: o.weddingDate || '', replies: rows }), true;
  }
  return send(res, 404, { error: 'Not found' }), true;
}

// For the admin page: how many replies an order has.
export function replyCount(root, id) {
  try { return replies(root).prepare('SELECT COUNT(*) AS n, SUM(CASE WHEN attending=1 THEN guests ELSE 0 END) AS g FROM rsvps WHERE order_id = ?').get(id); } catch { return { n: 0, g: 0 }; }
}
