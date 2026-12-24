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

// A simple counter per address. Returns true once an address goes over `max` within `windowMs`.
export function makeLimiter(max, windowMs) {
  const seen = new Map();
  let lastSweep = Date.now();
  return function tooMany(ip) {
    const now = Date.now();
    if (now - lastSweep > windowMs) {
      for (const [k, list] of seen) if (!list.some((t) => now - t < windowMs)) seen.delete(k);
      lastSweep = now;
    }
    const list = (seen.get(ip) || []).filter((t) => now - t < windowMs);
    list.push(now);
    seen.set(ip, list);
    return list.length > max;
  };
}
