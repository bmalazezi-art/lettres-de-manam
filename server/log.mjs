// The shop's log: one line of JSON per event, so problems are easy to find:
//   journalctl -u lettres-de-manam -o cat | grep '"level":"error"'
// Personal and secret details never go in here. Orders are named by their number only.

const SECRET_KEY = /pass|secret|token|cookie|authorization|csrf|iban|accesskey|requestkey|(^|_)key$/i;

// Error texts from email servers often repeat addresses and links: take them out.
export function safeText(v) {
  return String(v == null ? '' : v)
    .replace(/[^\s<>"'(),;:]+@[^\s<>"'(),;:]+/g, '[email]')
    .replace(/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g, '[account]')
    .replace(/\/my\/[A-Za-z0-9_-]+/g, '/my/[private]')
    .replace(/([?&](?:k|t|data|ss\d|sign|email|to)=)[^&\s]+/gi, '$1[private]')
    .replace(/[\r\n\t]+/g, ' ')
    .slice(0, 600);
}

function clean(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields || {})) {
    if (v === undefined) continue;
    if (SECRET_KEY.test(k)) out[k] = '[private]';
    else if (typeof v === 'number' || typeof v === 'boolean' || v === null) out[k] = v;
    else if (v instanceof Error) out[k] = safeText(v.message);
    else out[k] = safeText(typeof v === 'object' ? JSON.stringify(v) : v);
  }
  return out;
}

export function log(level, event, fields) {
  const line = JSON.stringify({ time: new Date().toISOString(), level, event, ...clean(fields) });
  (level === 'error' || level === 'warn' ? console.error : console.log)(line);
}
export const info = (event, fields) => log('info', event, fields);
export const warn = (event, fields) => log('warn', event, fields);
export const error = (event, fields) => log('error', event, fields);
