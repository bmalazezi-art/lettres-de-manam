// Digital "opening letter" invitations.
//   GET  /api/lettre?id=LM-…            the couple's wording, for the invitation link (only once the order is delivered)
//   POST /api/lettre/rsvp               a guest's reply
//   GET  /api/lettre/replies?id=…&k=…   the replies, for the couple's private page (k is their secret key)
//   GET  /api/lettre/photo?id=…&n=…     one of the couple's thank-you photos
//   POST /api/lettre/couple             the couple saves their thank-you note, photo link and video (needs k)
//   POST /api/lettre/couple/photo       the couple adds a thank-you photo (needs k)
//   POST /api/lettre/couple/photo-remove   …or takes one away
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, existsSync, unlinkSync } from 'node:fs';
import { openDb, orderByGuestKey, saveOrder } from './db.mjs';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { clientIp, makeLimiter, makeMissLimiter } from './net.mjs';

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

// A YouTube or Vimeo link turned into a safe player address; anything else is dropped.
export function videoEmbed(link) {
  let u;
  try { u = new URL(String(link || '').trim()); } catch { return ''; }
  if (u.protocol !== 'https:') return '';
  const host = u.hostname.replace(/^www\.|^m\./, '');
  let id = '';
  if (host === 'youtu.be') id = u.pathname.slice(1);
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/) || [])[1] || '';
  if (id) return /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1` : '';
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const m = u.pathname.match(/(?:^|\/)(\d{5,12})(?:\/([0-9a-f]{6,20}))?/);
    if (m) return `https://player.vimeo.com/video/${m[1]}${m[2] ? '?h=' + m[2] : ''}`;
  }
  return '';
}
const httpsLink = (v) => { try { const u = new URL(String(v || '').trim()); return u.protocol === 'https:' ? u.href.slice(0, 300) : ''; } catch { return ''; } };
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
// Sealed until opensOn: kept shut on the server too, from the first moment that date begins anywhere in the world.
export const isSealed = (order, now = Date.now()) => isDate(order.opensOn) && now < Date.parse(order.opensOn + 'T00:00:00Z') - 14 * 3600e3;

// The wording the invitation shows. Only what guests should see: no email, phone or prices.
// The note written for this guest (matched on the name in their link), never anyone else's.
const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function noteFor(order, to) {
  if (!to) return '';
  for (const line of String(order.guestNotes || '').split('\n')) { const i = line.indexOf(':'); if (i > 0 && fold(line.slice(0, i)) === fold(to)) return clean(line.slice(i + 1), 400); }
  return '';
}
export function publicLetter(order, to = '') {
  const pick = (k, n) => clean(order[k], n);
  const multi = (k, n, max = 8) => String(order[k] || '').split('\n').map((l) => clean(l, n)).filter(Boolean).slice(0, max).join('\n');
  const design = String((order.pieceIds || [])[0] || 'l_bordeaux').replace(/^l_/, '');
  if (isSealed(order)) return { design, sealed: true, w: { name1: pick('name1', 40), name2: pick('name2', 40), opensOn: order.opensOn } };
  return {
    design,
    w: {
      name1: pick('name1', 40), name2: pick('name2', 40), date: pick('weddingDate', 10), time: pick('weddingTime', 5),
      venue: pick('ceremony', 80), town: pick('town', 80), address: pick('venueAddress', 160), hosts: pick('hosts', 90),
      rsvpBy: pick('rsvpBy', 10), programme: multi('programme', 140), menu: multi('menu', 180, 6), story: multi('story', 320), details: multi('details', 420),
      video: videoEmbed(order.video), thanks: multi('thanks', 600, 6), gallery: httpsLink(order.gallery),
      photos: (order.lettrePhotos || []).length, note: noteFor(order, to), wishes: Boolean(order.wishKey),
      attireCode: /^(blacktie|formal|cocktail|garden)$/.test(order.attireCode || '') ? order.attireCode : '',
      attireColours: /^[a-z]+(,[a-z]+){0,5}$/.test(order.attireColours || '') ? order.attireColours : '',
      attireAvoid: pick('attireAvoid', 40), attireNote: pick('attireNote', 60),
    },
  };
}

// Thank-you photos live in orders/lettre/<order id>/ (private folder, never on GitHub).
const photoDir = (root, id) => join(root, 'orders', 'lettre', cleanId(id));
const IMG = [['jpg', 'image/jpeg', [0xff, 0xd8, 0xff]], ['png', 'image/png', [0x89, 0x50, 0x4e, 0x47]], ['webp', 'image/webp', [0x52, 0x49, 0x46, 0x46]]];
const MAX_PHOTOS = 24;

function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
const keyMatches = (a, b) => {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
};
// a small limit per address, so nobody can flood a couple's replies
const tooMany = makeLimiter(20, 10 * 60e3);
const guesses = makeMissLimiter(30, 10 * 60e3); // links and keys that do not exist

function readJson(req, limit, done) {
  let body = '', size = 0;
  req.setEncoding('utf8');
  req.on('data', (c) => { size += c.length; if (size > limit) { req.destroy(); return; } body += c; });
  req.on('end', () => { let d; try { d = JSON.parse(body); } catch { d = null; } done(d); });
}

export function handleLettre(req, res, { root }) {
  const u = new URL(req.url, 'http://x');
  if (!u.pathname.startsWith('/api/lettre')) return false;
  openDb(root);
  const ip = clientIp(req);
  if (guesses.blocked(ip)) return send(res, 429, { error: 'Too many tries. Please wait a few minutes.' }), true;
  // Guests' links carry a random key, not the order number. A refunded letter is no longer shown.
  const live = (id) => { const o = orderByGuestKey(cleanId(id)); const ok = isLettre(o) && o.lettreKey && !o.lettreOff && o.paymentStatus !== 'refunded'; if (!ok) guesses.miss(ip); return ok ? o : null; };

  if (u.pathname === '/api/lettre' && req.method === 'GET') {
    const o = live(u.searchParams.get('id'));
    if (!o) return send(res, 404, { error: 'Not found' }), true;
    return send(res, 200, publicLetter(o, u.searchParams.get('to') || '')), true;
  }

  if (u.pathname === '/api/lettre/rsvp' && req.method === 'POST') {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (c) => { body += c; if (body.length > 8000) req.destroy(); });
    req.on('end', () => {
      try {
        const d = JSON.parse(body);
        const o = live(d.id);
        if (!o) return send(res, 404, { error: 'This invitation is not active.' });
        if (tooMany(ip)) return send(res, 429, { error: 'Too many replies from here.' });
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
    if (!o || !keyMatches(u.searchParams.get('k'), o.lettreKey)) return o && guesses.miss(ip), send(res, 404, { error: 'Not found' }), true;
    const rows = replies(root).prepare('SELECT created_at, name, attending, guests, diet, song, note FROM rsvps WHERE order_id = ? ORDER BY created_at DESC').all(o.id);
    return send(res, 200, { names: [o.name1, o.name2].filter(Boolean).join(' & '), date: o.weddingDate || '', replies: rows,
      thanks: o.thanks || '', gallery: o.gallery || '', video: o.video || '', photos: (o.lettrePhotos || []).length, opensOn: o.opensOn || '' }), true;
  }

  if (u.pathname === '/api/lettre/photo' && req.method === 'GET') {
    const o = live(u.searchParams.get('id'));
    const name = o && !isSealed(o) ? (o.lettrePhotos || [])[Number(u.searchParams.get('n'))] : null;
    const file = name ? join(photoDir(root, o.id), name.replace(/[^\w.]/g, '')) : '';
    if (!file || !existsSync(file)) return send(res, 404, { error: 'Not found' }), true;
    const type = (IMG.find(([ext]) => file.endsWith('.' + ext)) || IMG[0])[1];
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
    res.end(readFileSync(file));
    return true;
  }

  if (u.pathname.startsWith('/api/lettre/couple') && req.method === 'POST') {
    const big = u.pathname === '/api/lettre/couple/photo';
    readJson(req, big ? 9 * 1024 * 1024 : 20000, (d) => {
      if (!d) return send(res, 400, { error: 'Something went wrong.' });
      const o = live(d.id);
      if (!o || !keyMatches(d.k, o.lettreKey)) return o && guesses.miss(ip), send(res, 404, { error: 'Not found' });
      if (u.pathname === '/api/lettre/couple') {
        if ('thanks' in d) o.thanks = String(d.thanks || '').replace(/\r/g, '').slice(0, 2400);
        if ('gallery' in d) { const g = String(d.gallery || '').trim(); if (g && !httpsLink(g)) return send(res, 400, { error: 'The photo link must start with https://' }); o.gallery = g.slice(0, 300); }
        if ('video' in d) { const v = String(d.video || '').trim(); if (v && !videoEmbed(v)) return send(res, 400, { error: 'Please paste a YouTube or Vimeo link.' }); o.video = v.slice(0, 300); }
        saveOrder(o);
        return send(res, 200, { ok: true });
      }
      if (u.pathname === '/api/lettre/couple/photo') {
        const list = o.lettrePhotos || [];
        if (list.length >= MAX_PHOTOS) return send(res, 400, { error: `You can add up to ${MAX_PHOTOS} photos.` });
        const m = String(d.photo || '').match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
        const bytes = m ? Buffer.from(m[2], 'base64') : null;
        const kind = bytes && IMG.find(([, , sig]) => sig.every((b, i) => bytes[i] === b));
        if (!kind || bytes.length > 6 * 1024 * 1024) return send(res, 400, { error: 'Please choose a JPG, PNG or WebP photo under 6 MB.' });
        const name = `${Date.now().toString(36)}${randomBytes(4).toString('hex')}.${kind[0]}`;
        mkdirSync(photoDir(root, o.id), { recursive: true });
        writeFileSync(join(photoDir(root, o.id), name), bytes);
        o.lettrePhotos = [...list, name];
        saveOrder(o);
        return send(res, 200, { ok: true, photos: o.lettrePhotos.length });
      }
      if (u.pathname === '/api/lettre/couple/photo-remove') {
        const list = o.lettrePhotos || [], n = Number(d.n), name = list[n];
        if (!name) return send(res, 404, { error: 'Not found' });
        try { unlinkSync(join(photoDir(root, o.id), name)); } catch {}
        o.lettrePhotos = list.filter((_, i) => i !== n);
        saveOrder(o);
        return send(res, 200, { ok: true, photos: o.lettrePhotos.length });
      }
      send(res, 404, { error: 'Not found' });
    });
    return true;
  }
  return send(res, 404, { error: 'Not found' }), true;
}

// For the admin page: how many replies an order has.
export function replyCount(root, id) {
  try { return replies(root).prepare('SELECT COUNT(*) AS n, SUM(CASE WHEN attending=1 THEN guests ELSE 0 END) AS g FROM rsvps WHERE order_id = ?').get(id); } catch { return { n: 0, g: 0 }; }
}
