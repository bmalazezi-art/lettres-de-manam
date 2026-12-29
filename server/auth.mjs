// Signing in to /admin, with a username (or email address) and a password.
// · ADMIN_USER in .env is the username or email. Capital letters make no difference in it.
// · The password itself is never saved: .env holds ADMIN_PASSWORD_HASH, made with  npm run admin-password
// · A signed-in browser gets a random key in a cookie. The database keeps only a scrambled form of it.
// · Signed out after 2 hours without use, and after 12 hours in any case.
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { transaction } from './db.mjs';
import { makeMissLimiter } from './net.mjs';
import * as log from './log.mjs';

const N = 2 ** 15, R = 8, P = 1, LEN = 32;
const derive = (password, salt, n = N, r = R, p = P) => new Promise((ok, no) => scrypt(String(password).normalize('NFC'), salt, LEN, { N: n, r, p, maxmem: 128 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return ['scrypt', N, R, P, salt.toString('base64url'), (await derive(password, salt)).toString('base64url')].join(':');
}
const parseHash = (v) => { const [kind, n, r, p, salt, hash] = String(v || '').split(':'); return kind === 'scrypt' && +n >= 2 ** 14 && +n <= 2 ** 17 && +r === 8 && +p >= 1 && +p <= 4 && salt && hash ? { n: +n, r: +r, p: +p, salt: Buffer.from(salt, 'base64url'), hash: Buffer.from(hash, 'base64url') } : null; };
export const validHash = (v) => { const h = parseHash(v); return Boolean(h && h.hash.length === LEN && h.salt.length >= 16); };

const IDLE = 2 * 3600e3, LONGEST = 12 * 3600e3;
const sha = (v) => createHash('sha256').update(v).digest('hex');
const plain = (v) => String(v || '').normalize('NFC').trim().toLowerCase();
const same = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return x.length > 0 && x.length === y.length && timingSafeEqual(x, y); };

/** Everything the admin page needs to know who is signed in. secure: the shop runs on https. */
export function createAuth({ env, secure }) {
  // The browser only sends a "__Host-" cookie over https, and only to exactly this website.
  const cookieName = secure ? '__Host-lm_admin' : 'lm_admin';
  const wrong = makeMissLimiter(10, 15 * 60e3); // 10 wrong passwords: that address waits up to 15 minutes
  // On your own computer the old ADMIN_PASSWORD line still works; it is hashed in memory when the site starts.
  const stored = validHash(env.ADMIN_PASSWORD_HASH) ? Promise.resolve(env.ADMIN_PASSWORD_HASH) : !secure && env.ADMIN_PASSWORD ? hashPassword(env.ADMIN_PASSWORD) : null;
  const user = plain(env.ADMIN_USER) || (secure ? '' : 'manam'); // on the live shop you choose your own
  const tag = stored && stored.then((h) => sha(`admin:${user}:${h}`)); // a new username or password signs everyone out
  let queue = Promise.resolve(); // one password check at a time: each needs 32 MB of memory

  const cookieOf = (req) => { for (const part of String(req.headers.cookie || '').split(';')) { const i = part.indexOf('='); if (part.slice(0, i).trim() === cookieName) return part.slice(i + 1).trim(); } return ''; };
  const setCookie = (value, age) => `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure ? '; Secure' : ''}`;

  return {
    secure,
    configured: Boolean(stored && user),
    blocked: (ip) => wrong.blocked(ip),

    // Returns the Set-Cookie header when both are right, otherwise null. It never says which one was wrong,
    // and a wrong username takes just as long as a wrong password.
    async signIn(username, password, ip) {
      if (!stored || !user || typeof password !== 'string' || !password || password.length > 500) { wrong.miss(ip); return null; }
      const h = parseHash(await stored);
      const check = queue.then(() => derive(password, h.salt, h.n, h.r, h.p));
      queue = check.catch(() => {});
      const passwordOk = timingSafeEqual(await check, h.hash), userOk = same(sha(plain(username)), sha(user));
      if (!passwordOk || !userOk) {
        const n = wrong.miss(ip);
        log.warn('admin_wrong_sign_in', { ip, tries: n, locked: n >= 10 });
        return null;
      }
      const token = randomBytes(32).toString('base64url'), now = Date.now(), t = await tag;
      transaction((db) => {
        db.prepare('DELETE FROM admin_sessions WHERE last_seen_at < ? OR created_at < ?').run(now - IDLE, now - LONGEST);
        db.prepare('INSERT INTO admin_sessions (token_hash, csrf, password_tag, created_at, last_seen_at) VALUES (?,?,?,?,?)').run(sha(token), randomBytes(24).toString('base64url'), t, now, now);
      });
      wrong.clear(ip);
      log.info('admin_signed_in', { ip });
      return setCookie(token, LONGEST / 1000);
    },

    // The signed-in session of this request, or null.
    async session(req) {
      const token = cookieOf(req);
      if (!stored || !/^[\w-]{43}$/.test(token)) return null;
      const now = Date.now(), t = await tag;
      return transaction((db) => {
        const s = db.prepare('SELECT * FROM admin_sessions WHERE token_hash = ?').get(sha(token));
        if (!s) return null;
        if (now - s.last_seen_at > IDLE || now - s.created_at > LONGEST || s.password_tag !== t) { db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(s.token_hash); return null; }
        if (now - s.last_seen_at > 60e3) db.prepare('UPDATE admin_sessions SET last_seen_at = ? WHERE token_hash = ?').run(now, s.token_hash);
        return s;
      });
    },
    csrfOk: (session, given) => same(session.csrf, given),
    signOut(session) {
      transaction((db) => db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(session.token_hash));
      return setCookie('', 0);
    }
  };
}

// A form must come from this very website.
export function sameOrigin(req) {
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return false;
  const origin = req.headers.origin;
  if (!origin) return true; // very old browsers; the form key is checked as well
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}
