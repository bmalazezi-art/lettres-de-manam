// Paysera Checkout: builds the signed payment link and checks Paysera's payment confirmations.
// Guide: https://developers.paysera.com/guides/checkout-classic/getting-started/making-your-first-payment/processing-callback
// The checks follow Paysera's own library (github.com/paysera/lib-webtopay: CallbackValidator, SSOpenSslSignChecker).
import { createHash, createPublicKey, createDecipheriv, timingSafeEqual, verify } from 'node:crypto';
import * as log from './log.mjs';

const md5 = (s) => createHash('md5').update(s).digest('hex');
const toUrlSafe = (b64) => b64.replace(/\+/g, '-').replace(/\//g, '_');
const fromUrlSafe = (s) => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

export function payseraConfigured(env) {
  return Boolean(env.PAYSERA_PROJECT_ID && env.PAYSERA_PASSWORD);
}

export function paymentUrl(env, { orderId, amountCents, currency, email, fullName, country, acceptUrl, cancelUrl, callbackUrl }) {
  const [first, ...rest] = String(fullName || '').trim().split(/\s+/);
  const params = {
    projectid: env.PAYSERA_PROJECT_ID,
    orderid: orderId,
    amount: String(amountCents),
    currency,
    accepturl: acceptUrl,
    cancelurl: cancelUrl,
    callbackurl: callbackUrl,
    version: env.PAYSERA_VERSION || '1.8',
    test: env.PAYSERA_TEST === '0' ? '0' : '1',
    paytext: 'Lettres de Manam order [order_nr] ([site_name])',
    p_email: email || '',
    p_firstname: first || '',
    p_lastname: rest.join(' '),
    lang: 'ENG'
  };
  if (country && /^[A-Za-z]{2}$/.test(country)) params.country = country.toUpperCase();
  const query = new URLSearchParams(params).toString();
  const data = toUrlSafe(Buffer.from(query).toString('base64'));
  const sign = md5(data + env.PAYSERA_PASSWORD);
  return `https://www.paysera.com/pay/?data=${encodeURIComponent(data)}&sign=${sign}`;
}

// ---- Paysera's public key, used to check that a confirmation was really signed by Paysera.
const KEY_URL = 'https://www.paysera.com/download/public.key';
const DAY = 24 * 3600e3;
let cached = null; // { key, at }
let lastTry = 0;
export async function payseraPublicKey({ fresh = false } = {}) {
  const now = Date.now();
  if (cached && !fresh && now - cached.at < DAY) return cached.key;
  if (now - lastTry < 60e3) return cached ? cached.key : null; // at most one download a minute
  lastTry = now;
  try {
    const r = await fetch(KEY_URL, { redirect: 'error', signal: AbortSignal.timeout(8000) });
    const pem = r.status === 200 ? await r.text() : '';
    if (!pem.startsWith('-----BEGIN ')) throw new Error('unexpected answer ' + r.status);
    cached = { key: createPublicKey(pem), at: now };
  } catch (e) {
    log.warn('paysera_public_key_unavailable', { error: e });
  }
  return cached ? cached.key : null;
}

function decrypt(data, password) {
  const all = fromUrlSafe(data);
  if (all.length < 29) return null;
  // PHP's openssl_decrypt fills a short key with zeros and cuts a long one; do the same.
  const key = Buffer.alloc(32);
  Buffer.from(password).copy(key);
  try {
    const d = createDecipheriv('aes-256-gcm', key, all.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(all.subarray(-16));
    return Buffer.concat([d.update(all.subarray(12, -16)), d.final()]).toString('utf8');
  } catch { return null; }
}

/**
 * Checks a payment confirmation. Returns
 *   { info }          Paysera really sent this: the payment details
 *   { refused }       not from Paysera, or not for this shop (the reason, for the log)
 *   { later: true }   cannot be checked right now: Paysera must try again
 */
export async function readCallback(env, params, getKey = payseraPublicKey) {
  const { data, ss1, ss2, ss3 } = params;
  if (!payseraConfigured(env)) return { refused: 'Paysera is not set up' };
  if (!data) return { refused: 'no data' };
  let query;
  if (ss1 || ss2 || ss3) {
    // Every signature that is there must be right.
    if (ss1) {
      const a = Buffer.from(md5(data + env.PAYSERA_PASSWORD)), b = Buffer.from(String(ss1));
      if (a.length !== b.length || !timingSafeEqual(a, b)) return { refused: 'wrong ss1 signature' };
    }
    const strong = ss3 ? ['ss3', ss3, 'RSA-SHA256'] : ss2 ? ['ss2', ss2, 'RSA-SHA1'] : null;
    if (strong) {
      const [name, value, algorithm] = strong;
      const good = (key) => { try { return verify(algorithm, Buffer.from(data), key, fromUrlSafe(value)); } catch { return false; } };
      let key = await getKey();
      if (key && !good(key)) key = (await getKey({ fresh: true })) || key; // Paysera may have changed its key
      if (key && !good(key)) return { refused: `wrong ${name} signature` };
      if (!key && !ss1) return { later: true };
      if (!key) log.warn('paysera_checked_with_password_only', { reason: 'public key unavailable' });
    }
    query = fromUrlSafe(data).toString('utf8');
  } else {
    // "Encryption mode" in the Paysera project: no signatures, the data itself is locked with the project password.
    query = decrypt(data, env.PAYSERA_PASSWORD);
    if (query === null) return { refused: 'not signed, and could not be decrypted' };
  }
  const p = Object.fromEntries(new URLSearchParams(query).entries());
  if (String(p.projectid || '') !== String(env.PAYSERA_PROJECT_ID)) return { refused: 'for another project' };
  return { info: normalise(p) };
}

// Versions up to 1.8 give cents (amount, payamount); version 1.9 gives "125.40" (request_amount, pay_amount).
const cents = (v) => { const n = Math.round(Number(v) * 100); return v !== undefined && v !== '' && Number.isFinite(n) ? n : null; };
const whole = (v) => (/^\d+$/.test(String(v ?? '')) ? Number(v) : null);
function normalise(p) {
  const v19 = p.request_amount !== undefined || p.pay_amount !== undefined;
  return {
    orderId: String(p.orderid || ''),
    status: String(p.status ?? ''),
    test: p.test === '1',
    requestId: String(p.requestid || p.request_id || '').slice(0, 80) || null,
    askedCents: v19 ? cents(p.request_amount) : whole(p.amount),
    askedCurrency: (v19 ? p.request_currency : p.currency) || null,
    paidCents: v19 ? cents(p.pay_amount) : whole(p.payamount),
    paidCurrency: (v19 ? p.pay_currency : p.paycurrency) || null
  };
}
