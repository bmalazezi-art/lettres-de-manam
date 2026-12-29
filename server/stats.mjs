// Private visitor stats, kept in your own database. No outside service, no IP addresses saved, nothing stored on a visitor's device.
// Only real people count: the page itself tells the server once somebody has touched, scrolled, clicked or typed (src/social.js).
// Programs that only fetch pages never do that. Your own devices are left out once you have opened /admin on them.
// A visitor is counted once a day using a scrambled code that changes every day, so nobody can be followed.
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { openDb } from './db.mjs';
import { clientIp, makeLimiter, readBody } from './net.mjs';
import { sameOrigin } from './auth.mjs';

let sdb = null;
function db(root) {
  if (sdb) return sdb;
  openDb(root);
  sdb = new DatabaseSync(join(root, 'data', 'shop.db'));
  sdb.exec(`PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS real_pages (day TEXT NOT NULL, path TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path));
    CREATE TABLE IF NOT EXISTS real_days (day TEXT PRIMARY KEY, visitors INTEGER NOT NULL DEFAULT 0, mobile INTEGER NOT NULL DEFAULT 0, design INTEGER NOT NULL DEFAULT 0, form INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS real_from (day TEXT NOT NULL, source TEXT NOT NULL, visits INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, source));`);
  // The older tables stat_pages, stat_days and stat_from also counted robots. They are kept, but no longer used.
  return sdb;
}

const BOTS = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|headless|lighthouse|pingdom|curl|wget|python|node-fetch/i;
let salt = { day: '', value: '', seen: new Set() };
// Where a visit came from, in plain words. The apps often hide it, but their own small browser says which app it is.
const APPS = [[/instagram/i, 'instagram'], [/tiktok|musical_ly|bytedance/i, 'tiktok'], [/pinterest/i, 'pinterest'], [/FBAN|FBAV|FB_IAB/, 'facebook']];
function sourceOf(ref, host, utm, ua) {
  if (utm) return utm.toLowerCase().slice(0, 30);
  let h = '';
  try { h = new URL(ref).hostname.replace(/^www\.|^m\.|^l\.|^lm\./, ''); } catch { /* no address given */ }
  if (h && h !== host) {
    if (/instagram/.test(h)) return 'instagram';
    if (/pinterest|pin\.it/.test(h)) return 'pinterest';
    if (/tiktok/.test(h)) return 'tiktok';
    if (/facebook|fb\./.test(h)) return 'facebook';
    if (/google\./.test(h)) return 'google';
    if (/bing\.|duckduckgo|yahoo|ecosia/.test(h)) return 'other search';
    if (/whatsapp|wa\.me/.test(h)) return 'whatsapp';
    return h.slice(0, 40);
  }
  const app = APPS.find(([re]) => re.test(ua));
  return app ? app[1] : 'direct';
}

// Marks a device as yours, so it is never counted. Sent only to a browser that is signed in to /admin.
export const ownDevice = (secure) => `lm_own=1; Path=/; HttpOnly; SameSite=Lax; Max-Age=${400 * 86400}${secure ? '; Secure' : ''}`;
const isOwn = (req) => /(?:^|;\s*)lm_own=1(?:;|$)/.test(String(req.headers.cookie || ''));

const tooMany = makeLimiter(200, 10 * 60e3);
const text = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

// POST /api/seen: a person is really looking at a page, or has started to fill in an order form.
// isPage tells whether the shop has a page with this name. The answer is always the same, whatever was counted.
export async function handleSeen(root, req, res, isPage) {
  try {
    const m = JSON.parse(await readBody(req, 2000));
    if (m && typeof m.page === 'string' && sameOrigin(req) && !isOwn(req) && !tooMany(clientIp(req))) countPerson(root, req, m, isPage);
  } catch (e) { /* stats must never break the site */ }
  if (!res.headersSent && !res.destroyed) { res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end(); }
}

function countPerson(root, req, m, isPage) {
  const ua = String(req.headers['user-agent'] || '');
  if (!ua || BOTS.test(ua)) return;
  const name = text(m.page, 80).replace(/^\//, '') || 'index.html';
  if (!isPage(name)) return;
  const day = new Date().toISOString().slice(0, 10);
  if (salt.day !== day) salt = { day, value: randomBytes(16).toString('hex'), seen: new Set() };
  const who = createHash('sha256').update(salt.value + clientIp(req) + ua).digest('hex').slice(0, 16);
  const first = (step) => { const k = who + step; if (salt.seen.has(k)) return false; salt.seen.add(k); return true; };
  const d = db(root);
  if (first('')) {
    const mobile = /mobile|iphone|android/i.test(ua) ? 1 : 0;
    d.prepare('INSERT INTO real_days (day, visitors, mobile) VALUES (?, 1, ?) ON CONFLICT(day) DO UPDATE SET visitors = visitors + 1, mobile = mobile + excluded.mobile').run(day, mobile);
    const src = sourceOf(text(m.from, 500), String(req.headers.host || '').replace(/^www\./, '').replace(/:\d+$/, ''), text(m.utm, 30).trim(), ua);
    d.prepare('INSERT INTO real_from (day, source, visits) VALUES (?, ?, 1) ON CONFLICT(day, source) DO UPDATE SET visits = visits + 1').run(day, src);
  }
  if (m.form !== true) d.prepare('INSERT INTO real_pages (day, path, views) VALUES (?, ?, 1) ON CONFLICT(day, path) DO UPDATE SET views = views + 1').run(day, name === 'index.html' ? '/' : '/' + name);
  // The way to an order. Each step counts a person once a day; whoever is at the form has chosen a design.
  const form = name === 'order.html' || (m.form === true && name === 'digital-letters.html');
  if ((form || /^suite-/.test(name) || name === 'digital-letters.html') && first('design')) d.prepare('UPDATE real_days SET design = design + 1 WHERE day = ?').run(day);
  if (form && first('form')) d.prepare('UPDATE real_days SET form = form + 1 WHERE day = ?').run(day);
}

// Totals for the last `days` days, for the admin page. since: the first day with a count.
export function statsSummary(root, days = 30) {
  const d = db(root), from = new Date(Date.now() - (days - 1) * 86400e3).toISOString().slice(0, 10);
  const perDay = d.prepare('SELECT * FROM real_days WHERE day >= ? ORDER BY day').all(from);
  const pages = d.prepare('SELECT path, SUM(views) AS views FROM real_pages WHERE day >= ? GROUP BY path ORDER BY views DESC').all(from);
  const sources = d.prepare('SELECT source, SUM(visits) AS visits FROM real_from WHERE day >= ? GROUP BY source ORDER BY visits DESC LIMIT 15').all(from);
  const sum = (k) => perDay.reduce((s, r) => s + r[k], 0);
  return { from, since: d.prepare('SELECT MIN(day) AS day FROM real_days').get().day, perDay, pages: pages.slice(0, 40), sources,
    visitors: sum('visitors'), mobile: sum('mobile'), design: sum('design'), form: sum('form'), views: pages.reduce((s, r) => s + Number(r.views), 0) };
}
