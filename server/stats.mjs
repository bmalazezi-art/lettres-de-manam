// Private visitor stats, kept in your own database. No cookies, no outside service, no IP addresses saved.
// A visitor is counted once a day using a scrambled code that changes every day, so nobody can be followed.
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { openDb } from './db.mjs';

let sdb = null;
function db(root) {
  if (sdb) return sdb;
  openDb(root);
  sdb = new DatabaseSync(join(root, 'data', 'shop.db'));
  sdb.exec(`PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS stat_pages (day TEXT NOT NULL, path TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path));
    CREATE TABLE IF NOT EXISTS stat_days (day TEXT PRIMARY KEY, visitors INTEGER NOT NULL DEFAULT 0, mobile INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS stat_from (day TEXT NOT NULL, source TEXT NOT NULL, visits INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, source));`);
  return sdb;
}

const BOTS = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|headless|lighthouse|pingdom|curl|wget|python|node-fetch/i;
let salt = { day: '', value: '', seen: new Set() };
// Where a visit came from, in plain words.
function sourceOf(ref, host, utm) {
  if (utm) return utm.toLowerCase().slice(0, 30);
  if (!ref) return 'direct';
  let h; try { h = new URL(ref).hostname.replace(/^www\.|^m\.|^l\.|^lm\./, ''); } catch { return 'direct'; }
  if (!h || h === host) return null; // moving around inside the site
  if (/instagram/.test(h)) return 'instagram';
  if (/pinterest|pin\.it/.test(h)) return 'pinterest';
  if (/tiktok/.test(h)) return 'tiktok';
  if (/facebook|fb\./.test(h)) return 'facebook';
  if (/google\./.test(h)) return 'google';
  if (/bing\.|duckduckgo|yahoo|ecosia/.test(h)) return 'other search';
  if (/whatsapp|wa\.me/.test(h)) return 'whatsapp';
  return h.slice(0, 40);
}

// Called for each page a person opens.
export function countVisit(root, req, page) {
  try {
    const ua = String(req.headers['user-agent'] || '');
    if (!ua || BOTS.test(ua) || req.headers['purpose'] === 'prefetch' || req.headers['sec-purpose']) return;
    if (req.headers['sec-fetch-dest'] && req.headers['sec-fetch-dest'] !== 'document') return; // phone previews inside a page
    const day = new Date().toISOString().slice(0, 10);
    if (salt.day !== day) salt = { day, value: randomBytes(16).toString('hex'), seen: new Set() };
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    const who = createHash('sha256').update(salt.value + ip + ua).digest('hex').slice(0, 16);
    const d = db(root);
    d.prepare('INSERT INTO stat_pages (day, path, views) VALUES (?, ?, 1) ON CONFLICT(day, path) DO UPDATE SET views = views + 1').run(day, page);
    if (!salt.seen.has(who)) {
      salt.seen.add(who);
      const mobile = /mobile|iphone|android/i.test(ua) ? 1 : 0;
      d.prepare('INSERT INTO stat_days (day, visitors, mobile) VALUES (?, 1, ?) ON CONFLICT(day) DO UPDATE SET visitors = visitors + 1, mobile = mobile + ?').run(day, mobile, mobile);
    }
    const u = new URL(req.url, 'http://x');
    const src = sourceOf(req.headers.referer, String(req.headers.host || '').replace(/^www\./, '').replace(/:\d+$/, ''), u.searchParams.get('utm_source'));
    if (src) d.prepare('INSERT INTO stat_from (day, source, visits) VALUES (?, ?, 1) ON CONFLICT(day, source) DO UPDATE SET visits = visits + 1').run(day, src);
  } catch (e) { /* stats must never break the site */ }
}

// Totals for the last `days` days, for the admin page.
export function statsSummary(root, days = 30) {
  const d = db(root), from = new Date(Date.now() - (days - 1) * 86400e3).toISOString().slice(0, 10);
  const perDay = d.prepare('SELECT day, visitors, mobile FROM stat_days WHERE day >= ? ORDER BY day').all(from);
  const pages = d.prepare('SELECT path, SUM(views) AS views FROM stat_pages WHERE day >= ? GROUP BY path ORDER BY views DESC LIMIT 40').all(from);
  const sources = d.prepare('SELECT source, SUM(visits) AS visits FROM stat_from WHERE day >= ? GROUP BY source ORDER BY visits DESC LIMIT 15').all(from);
  return { from, perDay, pages, sources, visitors: perDay.reduce((s, r) => s + r.visitors, 0), mobile: perDay.reduce((s, r) => s + r.mobile, 0), views: pages.reduce((s, r) => s + Number(r.views), 0) };
}
