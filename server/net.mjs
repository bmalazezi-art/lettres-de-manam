// The visitor's address, for limits like "20 replies per 10 minutes".
// On the real server Caddy passes every request on from 127.0.0.1, so there (TRUST_PROXY=1)
// we use the address Caddy writes as the last entry of X-Forwarded-For.
let trustProxy = false;
export function setTrustProxy(on) { trustProxy = Boolean(on); }

export function clientIp(req) {
  if (trustProxy) {
    const fwd = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (fwd.length) return fwd[fwd.length - 1];
  }
  return req.socket.remoteAddress || '';
}

// One home connection owns a whole block of IPv6 addresses, so those are counted together.
function group(ip) {
  const v = String(ip);
  if (!v.includes(':') || v.startsWith('::ffff:') || v === '::1') return v;
  const [head, tail = ''] = v.split('::');
  const a = head.split(':').filter(Boolean), b = tail.split(':').filter(Boolean);
  const all = v.includes('::') ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b] : a;
  return all.slice(0, 4).join(':') + '::/64';
}

function makeCounter(windowMs) {
  const seen = new Map();
  let lastSweep = Date.now();
  const recent = (key) => { const now = Date.now(); return (seen.get(key) || []).filter((t) => now - t < windowMs); };
  return {
    count: (ip) => recent(group(ip)).length,
    add(ip) {
      const now = Date.now();
      if (now - lastSweep > windowMs) {
        for (const [k, list] of seen) if (!list.some((t) => now - t < windowMs)) seen.delete(k);
        lastSweep = now;
      }
      const key = group(ip), list = recent(key);
      list.push(now);
      seen.set(key, list);
      return list.length;
    },
    clear: (ip) => seen.delete(group(ip))
  };
}

// A simple counter per address. Returns true once an address goes over `max` within `windowMs`.
export function makeLimiter(max, windowMs) {
  const c = makeCounter(windowMs);
  return (ip) => c.add(ip) > max;
}

// Counts only wrong tries (a wrong password, a link that does not exist), so guessing gets
// stopped while normal visitors never notice.
export function makeMissLimiter(max, windowMs) {
  const c = makeCounter(windowMs);
  return { blocked: (ip) => c.count(ip) >= max, miss: (ip) => c.add(ip), clear: c.clear };
}

// Reads what a form or page sent. Joined as bytes first, so an "é" is never cut in half.
export function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const parts = [];
    let size = 0, over = false;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { over = true; parts.length = 0; if (size > limit * 4) req.destroy(); return; }
      parts.push(c);
    });
    req.on('end', () => (over ? reject(Object.assign(new Error('That is too large to send.'), { httpStatus: 413 })) : resolve(Buffer.concat(parts).toString('utf8'))));
    req.on('error', reject);
    req.on('close', () => { if (!req.complete) reject(Object.assign(new Error('The connection was closed.'), { gone: true })); });
  });
}
