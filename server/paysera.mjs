// Paysera Checkout: builds the signed payment link and checks Paysera's payment confirmations.
// Spec: https://developers.paysera.com/en/checkout/integrations/integration-specification
import { createHash, timingSafeEqual } from 'node:crypto';

const md5 = (s) => createHash('md5').update(s).digest('hex');
const toUrlSafe = (b64) => b64.replace(/\+/g, '-').replace(/\//g, '_');
const fromUrlSafe = (s) => s.replace(/-/g, '+').replace(/_/g, '/');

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
    version: env.PAYSERA_VERSION || '1.6',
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

// Returns the decoded payment details if Paysera really sent them, otherwise null.
export function readCallback(env, { data, ss1 }) {
  if (!data || !ss1) return null;
  const expected = md5(data + env.PAYSERA_PASSWORD);
  const a = Buffer.from(expected), b = Buffer.from(String(ss1));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const query = Buffer.from(fromUrlSafe(data), 'base64').toString('utf8');
  return Object.fromEntries(new URLSearchParams(query).entries());
}
