// The real (online) server.  Run:  npm start
// Differences from dev.mjs: no live reload, no file watching, refuses to take orders it cannot charge,
// checks the settings at start, makes a database backup every day, and works behind Caddy (HTTPS).
import { createServer } from 'node:http';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from './build.mjs';
import { createApp, loadEnv } from './server/app.mjs';
import { setTrustProxy } from './server/net.mjs';
import { backupDb, pruneBackups, verifyBackup } from './server/db.mjs';
import { validHash } from './server/auth.mjs';
import { backupWorked, backupFailed } from './server/attention.mjs';
import * as log from './server/log.mjs';
import { payseraConfigured } from './server/paysera.mjs';
import { mailConfigured } from './server/mailer.mjs';
import { bankDetails } from './server/bank.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const env = loadEnv(root);
const port = Number(env.PORT) || 4321;
// Behind Caddy the site only listens on the server itself; Caddy is the door to the internet.
const host = env.HOST || '127.0.0.1';
setTrustProxy(env.TRUST_PROXY !== '0');

// ---- Settings check: stop if something would lose money or customer data, warn about the rest.
const problems = [];
const warnings = [];
const paymentsOff = env.PAYMENTS === 'off';
const bank = bankDetails(root);
const payOnline = payseraConfigured(env) && !paymentsOff;
if (!/^https:\/\/[^/]+/.test(env.SITE_URL || '')) problems.push('SITE_URL must be the shop\'s https:// address, e.g. https://lettresdemanam.com (payment confirmations and digital letter links use it).');
if (!(env.ADMIN_USER || '').trim()) problems.push('ADMIN_USER is empty: choose the username (or email address) you sign in to /admin with.');
if (!validHash(env.ADMIN_PASSWORD_HASH)) problems.push('The admin password is not set. Run:  npm run admin-password  (it writes ADMIN_PASSWORD_HASH to .env; the old ADMIN_PASSWORD line is no longer used online).');
if (!payOnline && bank) {
  warnings.push('Customers pay by bank transfer (the account in src/shop-config.js). Confirm each payment in /admin when the money arrives.');
  if (!mailConfigured(env)) problems.push('With bank transfer, email must work (SMTP_HOST, SMTP_USER, SMTP_PASS): it is how customers get the payment details.');
  if (!env.SHOP_EMAIL) problems.push('With bank transfer, SHOP_EMAIL must be set: it is how you hear about each new order.');
} else if (paymentsOff) {
  // Open without online payment: orders come in by email and you arrange the payment yourself.
  warnings.push('PAYMENTS=off: customers order without paying online. You arrange the payment with them yourself.');
  if (env.EMAIL === 'off') warnings.push('EMAIL=off: nobody is emailed, not even you about a new order. Look in /admin every day and write to the customers yourself.');
  else {
    if (!mailConfigured(env)) problems.push('With PAYMENTS=off, email must work (SMTP_HOST, SMTP_USER, SMTP_PASS): it is how customers get their confirmation. (To open without email for now, set EMAIL=off.)');
    if (!env.SHOP_EMAIL) problems.push('With PAYMENTS=off, SHOP_EMAIL must be set: it is how you hear about each new order.');
  }
} else {
  if (!payseraConfigured(env)) problems.push('PAYSERA_PROJECT_ID and PAYSERA_PASSWORD are empty: customers could not pay. (To open without online payment, fill in bankTransfer in src/shop-config.js, or set PAYMENTS=off.)');
  if (env.PAYSERA_TEST !== '0') warnings.push('PAYSERA_TEST is not 0: only TEST payments work, no real money. Set PAYSERA_TEST=0 when you are ready to sell.');
  if (!mailConfigured(env)) warnings.push('Email is not set up (SMTP_HOST, SMTP_USER, SMTP_PASS): customers will not receive their files.');
  if (!env.SHOP_EMAIL) warnings.push('SHOP_EMAIL is empty: you will not be emailed about printed orders.');
}
for (const w of warnings) console.warn('  ! ' + w);
if (problems.length && env.ALLOW_UNSAFE_START !== '1') {
  console.error('\n  The shop did not start. Fix these lines in .env first:\n');
  for (const p of problems) console.error('  ✗ ' + p);
  console.error('');
  process.exit(1);
}

build();

// ---- Daily database backup, keeping the last 30 days in data/backups/.
// Each copy is read back from end to end: a backup that cannot be opened is not a backup.
function dailyBackup() {
  try {
    const file = backupDb(), r = verifyBackup(file);
    const removed = pruneBackups(30);
    backupWorked();
    log.info('backup_saved', { file: file.split('/').pop(), orders: r.orders, old_removed: removed });
  } catch (e) {
    backupFailed(e.message);
    log.error('backup_failed', { error: e });
  }
}
setTimeout(dailyBackup, 60e3);
setInterval(dailyBackup, 24 * 3600e3).unref();

process.on('unhandledRejection', (e) => log.error('unhandled_error', { error: e, at: String(e && e.stack || '').split('\n')[1] }));

const app = createApp({ root, env, port, production: true });
const server = createServer(app);
server.requestTimeout = 120e3;
server.headersTimeout = 30e3;
server.listen(port, host, () => {
  console.log(`Lettres de Manam is running on ${host}:${port} for ${env.SITE_URL || '(no SITE_URL)'}`);
});

// Finish the requests and the job in progress before stopping (e.g. during an update). A job that takes
// longer than a minute is picked up again after the restart (server/jobs.mjs).
let stopping = false;
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    if (stopping) return;
    stopping = true;
    log.info('stopping');
    const closed = new Promise((done) => server.close(done));
    server.closeIdleConnections();
    setTimeout(() => process.exit(0), 60e3).unref();
    Promise.all([closed, app.stop()]).then(() => process.exit(0));
  });
}
