// Tests the whole way from order to payment to files to email, through the real website code.
//   npm test
// Everything happens in a throwaway folder: no real orders, no real payments, no real emails.
// Paysera is played by a key pair made here; making files and sending emails are replaced by stand-ins
// that can be told to fail. (The real PDFs are tested in server/print.test.mjs, real SMTP in server/mailer.test.mjs.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { mkdtempSync, cpSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, createSign, createCipheriv, generateKeyPairSync, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from './app.mjs';
import { hashPassword } from './auth.mjs';
import { getOrder, saveOrder, listOrders, changeOrder, transaction, closeDb } from './db.mjs';
import { orderJobs, orderAttempts, enqueue } from './jobs.mjs';
import { paymentEvents } from './payments.mjs';
import { parseCents } from './admin.mjs';

const code = join(dirname(fileURLToPath(import.meta.url)), '..');
const root = mkdtempSync(join(tmpdir(), 'lm-shop-'));
cpSync(join(code, 'src'), join(root, 'src'), { recursive: true, filter: (f) => !/\.(jpg|jpeg|png|webp|mp4|gif)$/i.test(f) });
mkdirSync(join(root, 'dist'));
writeFileSync(join(root, 'dist', 'index.html'), '<html><head></head><body>shop</body></html>');

// The log is checked at the end: nothing private may ever appear in it.
const logged = [];
for (const k of ['log', 'error']) console[k] = (...a) => { logged.push(a.join(' ')); if (process.env.SHOW_LOG) process.stderr.write(a.join(' ') + '\n'); };

const USER = 'Owner@Example.com', PASSWORD = 'a long test password 123';
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
let paySeraKey = publicKey;
const env = { SITE_URL: 'https://shop.example', PAYSERA_PROJECT_ID: '4242', PAYSERA_PASSWORD: 'test-project-password-0123456789', PAYSERA_TEST: '0',
  SMTP_HOST: 'mail.invalid', SMTP_USER: 'shop@example.com', SMTP_PASS: 'smtp-secret-value', SHOP_EMAIL: 'owner@example.com', ADMIN_USER: USER, ADMIN_PASSWORD_HASH: await hashPassword(PASSWORD) };

const sent = [];
let failFiles = 0, failEmail = 0, failWith = () => new Error('421 try again later for person@example.com');
let rendered = 0, slow = 0;
const render = async (r, order, dir, formats) => {
  rendered++;
  if (slow) await new Promise((ok) => setTimeout(ok, slow));
  if (failFiles > 0) { failFiles--; writeFileSync(join(dir, 'half.pdf'), 'half'); throw new Error('Chrome stopped working'); }
  return (order.pieceIds).flatMap((piece) => formats.map((kind) => { const path = join(dir, `${piece}.${kind}`); writeFileSync(path, `${kind} ${order.name1}`); return { piece, kind, path }; }));
};
const send = async (e, message) => { if (failEmail > 0) { failEmail--; throw failWith(); } sent.push(message); return { sent: true }; };
const renderCard = async () => [];

let ip = 1; // each request can come from another visitor
const app = createApp({ root, env, port: 0, production: true, payseraKey: async () => paySeraKey, jobs: { render, renderCard, send } });
const { setTrustProxy } = await import('./net.mjs');
setTrustProxy(true);
const server = createServer(app);
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const port = server.address().port;
test.after(async () => { await app.stop(); server.close(); closeDb(); rmSync(root, { recursive: true, force: true }); });

function call(method, path, { body, headers = {}, from, to = port } = {}) {
  return new Promise((ok, no) => {
    const r = request({ host: '127.0.0.1', port: to, method, path, headers: { host: 'shop.example', 'x-forwarded-for': from || `10.0.0.${ip}`, ...(body ? { 'content-length': Buffer.byteLength(body) } : {}), ...headers } }, (res) => {
      const parts = []; res.on('data', (c) => parts.push(c)); res.on('end', () => { const text = Buffer.concat(parts).toString(); ok({ status: res.statusCode, headers: res.headers, text, json: () => JSON.parse(text) }); });
    });
    r.on('error', no); r.end(body);
  });
}
const until = async (check, what) => { for (let i = 0; i < 200; i++) { if (await check()) return; await new Promise((ok) => setTimeout(ok, 20)); } assert.fail('waited too long for: ' + what); };
const runNow = (id) => { transaction((db) => db.prepare("UPDATE jobs SET run_at = '2000-01-01' WHERE order_id = ? AND status = 'queued'").run(id)); enqueue(id, 'email', 'status-printing'); }; // the next try would come minutes later

const input = (x = {}) => ({ format: 'digital', suiteId: 'valmont', colourId: Object.keys(catalog.valmont.colours)[0], pieceIds: ['invitation'], fullName: 'Test Customer', email: `c${randomBytes(4).toString('hex')}@example.com`, country: 'France', name1: 'Élise', name2: 'Henri', weddingDate: '2027-09-25', ceremony: 'Hôtel Émeraude, Prizren', approvedPreview: true, requestKey: randomBytes(24).toString('hex'), ...x });
const { loadShop } = await import('./pricing.mjs');
const { catalog } = loadShop(join(root, 'src'));
const place = (order) => call('POST', '/api/order', { body: JSON.stringify(order) });
async function order(x) { ip++; const r = await place(input(x)); assert.equal(r.status, 200, r.text); const out = r.json(); return { ...out, o: getOrder(out.id) }; }

// ---- What Paysera sends
const urlSafe = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
function paysera(o, x = {}, how = {}) {
  const cents = String(Math.round(o.amountToPay * 100));
  const data = urlSafe(Buffer.from(new URLSearchParams({ projectid: '4242', orderid: o.id, amount: cents, currency: 'EUR', payamount: cents, paycurrency: 'EUR', status: '1', test: '0', requestid: 'req-' + o.id, ...x }).toString()));
  const p = { data };
  if (how.ss1 !== false) p.ss1 = createHash('md5').update(data + (how.password || env.PAYSERA_PASSWORD)).digest('hex');
  if (how.rsa) p[how.rsa] = urlSafe(createSign(how.rsa === 'ss3' ? 'RSA-SHA256' : 'RSA-SHA1').update(data).sign(how.key || privateKey));
  return call('GET', '/api/paysera-callback?' + new URLSearchParams(p));
}

// ---- Signing in to /admin
async function signIn(password = PASSWORD, from = '10.9.9.9', username = USER) {
  const r = await call('POST', '/admin/login', { from, body: new URLSearchParams({ username, password, next: '/admin' }).toString(), headers: { origin: 'https://shop.example', 'content-type': 'application/x-www-form-urlencoded' } });
  return { ...r, cookie: String(r.headers['set-cookie'] || '').split(';')[0] };
}
const admin = { cookie: (await signIn()).cookie };
admin.get = (path) => call('GET', path, { headers: { cookie: admin.cookie } });
admin.key = ((await admin.get('/admin')).text.match(/name="_key" value="([\w-]+)"/) || [])[1];
admin.post = (path, form = {}, headers = {}) => call('POST', path, { body: new URLSearchParams({ _key: admin.key, ...form }).toString(), headers: { cookie: admin.cookie, origin: 'https://shop.example', ...headers } });
const said = (r) => decodeURIComponent(String(r.headers.location || '').split('msg=')[1] || '');

test('Paysera: a confirmed payment makes the files, sends the email and completes the order', async () => {
  const { id, o, payUrl, orderUrl } = await order();
  assert.ok(payUrl.startsWith('https://www.paysera.com/pay/?data='));
  assert.deepEqual([o.paymentStatus, o.pdfStatus, o.emailStatus, o.status], ['pending', 'pending', 'pending', 'awaiting payment']);
  // Coming back from the payment page proves nothing.
  await call('GET', '/thank-you.html?order=' + id + '&status=1');
  assert.equal(getOrder(id).paymentStatus, 'pending');
  assert.equal(rendered, 0, 'nothing is made before the payment');
  const r = await paysera(o, {}, { rsa: 'ss2' });
  assert.deepEqual([r.status, r.text], [200, 'OK']);
  await until(() => getOrder(id).status === 'delivered', 'delivery');
  const done = getOrder(id);
  assert.deepEqual([done.paymentStatus, done.pdfStatus, done.emailStatus], ['paid', 'completed', 'sent']);
  assert.ok(done.paidAt && done.filesAt && done.deliveredAt && done.paymentRef === 'req-' + id);
  const mail = sent.filter((m) => m.to === o.email);
  assert.equal(mail.length, 1);
  assert.equal(mail[0].attachments.length, 2);
  assert.ok(mail[0].text.includes(orderUrl), 'the email has the private link');
  const [e] = paymentEvents(id);
  assert.deepEqual([e.event, e.provider, e.reference, e.amount_cents, e.currency, e.recorded_by], ['paid', 'paysera', 'req-' + id, Math.round(o.amountToPay * 100), 'EUR', 'paysera']);
});

test('Paysera: false, foreign and wrong confirmations never pay an order', async () => {
  const { id, o } = await order();
  const other = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  for (const [what, args] of Object.entries({ 'wrong password': [{}, { password: 'nope' }], 'forged ss2': [{}, { rsa: 'ss2', key: other }], 'forged ss3': [{}, { rsa: 'ss3', key: other }], 'forged ss2 alone': [{}, { ss1: false, rsa: 'ss2', key: other }], 'another project': [{ projectid: '1' }], 'no signature': [{}, { ss1: false }] })) {
    assert.equal((await paysera(o, ...args)).status, 400, what);
    assert.equal(getOrder(id).paymentStatus, 'pending', what);
  }
  assert.equal((await call('GET', '/api/paysera-callback')).status, 400);
  assert.equal((await call('POST', '/api/paysera-callback', { body: 'orderid=' + id + '&status=1' })).status, 400);
  // Really signed, but not the right money:
  for (const x of [{ payamount: '1' }, { amount: '1', payamount: '1' }, { currency: 'ALL' }, { paycurrency: 'ALL' }, { test: '1' }]) {
    assert.equal((await paysera(o, { ...x, requestid: 'r' + JSON.stringify(x) })).text, 'OK');
    assert.equal(getOrder(id).paymentStatus, 'failed', JSON.stringify(x));
  }
  assert.ok(getOrder(id).attention, 'it asks for your attention');
  for (const status of ['0', '2', '3', '4', '5', '99', '']) { await paysera(o, { status, requestid: 's' + status }); assert.notEqual(getOrder(id).paymentStatus, 'paid', 'status ' + status); }
  assert.equal((await paysera({ id: 'LM-000000-NOPE', amountToPay: 5 })).text, 'OK', 'an unknown order is no reason to repeat');
  assert.equal(orderJobs(id).length, 0, 'no work was started');
  // A later, right payment still works.
  await paysera(o, { requestid: 'good' });
  assert.equal(getOrder(id).paymentStatus, 'paid');
});

test('Paysera: ss3, version 1.9 amounts, encrypted mode, and a missing public key', async () => {
  const a = await order(), v19 = (o, status = '1') => ({ amount: '', currency: '', payamount: '', paycurrency: '', request_amount: o.amountToPay.toFixed(2), request_currency: 'EUR', pay_amount: o.amountToPay.toFixed(2), pay_currency: 'EUR', status });
  assert.equal((await paysera(a.o, v19(a.o), { ss1: false, rsa: 'ss3' })).text, 'OK');
  assert.equal(getOrder(a.id).paymentStatus, 'paid');
  // Encryption mode, as Paysera's own library reads it: 12 bytes iv, the text, 16 bytes tag, project password as key.
  const b = await order(), key = Buffer.alloc(32); Buffer.from(env.PAYSERA_PASSWORD).copy(key);
  const lock = (text) => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv); return urlSafe(Buffer.concat([iv, c.update(text), c.final(), c.getAuthTag()])); };
  const cents = String(Math.round(b.o.amountToPay * 100));
  const text = new URLSearchParams({ projectid: '4242', orderid: b.id, amount: cents, currency: 'EUR', payamount: cents, paycurrency: 'EUR', status: '1' }).toString();
  assert.equal((await call('GET', '/api/paysera-callback?data=' + lock(text).slice(0, -6) + 'AAAAAA')).status, 400, 'changed on the way');
  assert.equal((await call('POST', '/api/paysera-callback', { body: 'data=' + encodeURIComponent(lock(text)) })).text, 'OK');
  assert.equal(getOrder(b.id).paymentStatus, 'paid');
  const c = await order();
  paySeraKey = null;
  assert.equal((await paysera(c.o, {}, { ss1: false, rsa: 'ss2' })).status, 503, 'cannot be checked now: Paysera tries again');
  assert.equal(getOrder(c.id).paymentStatus, 'pending');
  paySeraKey = publicKey;
});

test('the same payment message many times, also at the same moment, counts once', async () => {
  const { id, o } = await order();
  const before = rendered;
  const all = await Promise.all(Array.from({ length: 12 }, () => paysera(o)));
  assert.ok(all.every((r) => r.text === 'OK'));
  await until(() => getOrder(id).status === 'delivered', 'delivery');
  changeOrder(id, (x) => { x.status = 'completed'; });
  await paysera(o); await paysera(o);
  await new Promise((ok) => setTimeout(ok, 100));
  assert.equal(getOrder(id).status, 'completed', 'never moved back');
  assert.equal(paymentEvents(id).filter((e) => e.event === 'paid').length, 1);
  assert.equal(orderJobs(id).filter((j) => j.kind === 'files').length, 1);
  assert.equal(rendered - before, 1, 'files made once');
  assert.equal(sent.filter((m) => m.to === o.email).length, 1, 'one email');
  // A second, different payment is written down for you to refund, and changes nothing else.
  await paysera(o, { requestid: 'second' }); await paysera(o, { requestid: 'second' });
  assert.equal(paymentEvents(id).filter((e) => e.event === 'extra').length, 1);
  assert.match(getOrder(id).attention, /second payment/i);
});

test('the same order sent twice is saved once', async () => {
  ip++;
  const same = input(), n = listOrders().length;
  const answers = await Promise.all(Array.from({ length: 6 }, () => place(same)));
  assert.equal(new Set(answers.map((r) => r.json().id)).size, 1);
  assert.equal((await place({ ...same, submittedAt: 'later' })).json().id, answers[0].json().id);
  assert.equal(listOrders().length, n + 1);
  const other = await place({ ...same, name1: 'Another' });
  assert.equal(other.status, 409, 'a different order cannot hide behind the same key');
  assert.ok((await place({ ...same, requestKey: randomBytes(24).toString('hex') })).json().id !== answers[0].json().id, 'ordering the same again on purpose works');
});

test('prices, names and statuses come from the server, whatever the page sends', async () => {
  const cheat = { amountToPay: 0.01, price: 1, status: 'paid', paymentStatus: 'paid', paidAt: '2020-01-01', accessKey: 'x', guestKey: 'y', lettreKey: 'k', files: [{ file: '../../data/shop.db' }], suite: 'Fake', pieces: ['Everything'], attention: 'x', deliveredAt: 'x', _replies: 1 };
  const plain = await order(), { o } = await order(cheat);
  assert.equal(o.amountToPay, plain.o.amountToPay);
  assert.deepEqual([o.status, o.paymentStatus, o.suite, o.pieces, o.files, o.paidAt, o.lettreKey, o._replies], ['awaiting payment', 'pending', plain.o.suite, plain.o.pieces, undefined, undefined, undefined, undefined]);
  assert.match(o.accessKey, /^[\w-]{43}$/);
  for (const [bad, why] of [[{ email: 'nope' }, /email/], [{ email: 'a@b.com, c@d.com' }, /email/], [{ fullName: ' ' }, /name/], [{ suiteId: '__proto__' }, /suite/], [{ pieceIds: ['toString'] }, /piece/], [{ pieceIds: [] }, /piece/], [{ approvedPreview: false }, /preview/], [{ format: 'print', address: '' }, /address/], [{ promoCode: 'FREE100' }, /code/], [{ notes: 'x'.repeat(70000) }, /long/], [{ name1: { a: 1 } }, /readable/]]) {
    ip++; const r = await place(input(bad));
    assert.equal(r.status, 400, JSON.stringify(bad)); assert.match(r.json().error, why);
  }
  assert.equal((await call('POST', '/api/order', { body: '{broken' })).status, 400);
  // An accent that arrives in two halves stays whole.
  ip++;
  const body = Buffer.from(JSON.stringify(input({ name1: 'Élise', notes: 'ë'.repeat(3000) }))), cut = body.indexOf(Buffer.from('É')) + 1;
  const id = await new Promise((ok) => { const r = request({ host: '127.0.0.1', port, method: 'POST', path: '/api/order', headers: { 'x-forwarded-for': '10.1.1.1' } }, (res) => { let t = ''; res.on('data', (c) => { t += c; }); res.on('end', () => ok(JSON.parse(t).id)); }); r.write(body.subarray(0, cut)); setTimeout(() => r.end(body.subarray(cut)), 60); });
  assert.equal(getOrder(id).name1, 'Élise');
});

test('a card never keeps the sample words of the design: the order waits until the couple wrote their own', async () => {
  const send = (x) => place(input(x));
  const kensington = { suiteId: 'kensington', colourId: Object.keys(catalog.kensington.colours)[0] };
  const no = async (x, why) => { const r = await send(x); assert.equal(r.status, 400); assert.match(JSON.parse(r.text).error, why); };
  await no({ ceremony: 'Hôtel Émeraude' }, /town/); // the card would say ÎLE-DE-FRANCE
  await no(kensington, /reception.*hosts/); // MR & MRS EDWARD WHITMORE
  await no({ pieceIds: ['invitation', 'details', 'rsvp'] }, /details for guests.*R\.S\.V\.P\./); // cars from Paris at half past two
  await no({ pieceIds: ['place'], guestList: '' }, /guest/i);
  assert.equal((await send({ ...kensington, hosts: 'Mr & Mrs Krasniqi', reception: 'The Garden' })).status, 200);
  assert.equal((await send({ pieceIds: ['invitation', 'details', 'rsvp'], details: 'Dress code: Black tie', rsvpBy: '2027-08-01' })).status, 200);
});

test('files that fail: the payment stays, it is written down, and one press makes them', async () => {
  failFiles = 1;
  const { id, o, orderUrl } = await order();
  await paysera(o);
  await until(() => orderAttempts(id).some((a) => a.ok === 0), 'the first try to fail');
  let now = getOrder(id);
  assert.deepEqual([now.paymentStatus, now.pdfStatus, now.name1], ['paid', 'pending', 'Élise']);
  assert.ok(!existsSync(join(root, 'orders', 'files', id)), 'no half-made files');
  assert.ok(!readdirSync(join(root, 'orders', 'files')).some((f) => f.includes(id)), 'nothing left behind');
  assert.match(orderJobs(id)[0].last_error, /Chrome stopped/);
  // Use up the automatic tries.
  failFiles = 2;
  for (const n of [2, 3]) { runNow(id); await until(() => orderAttempts(id).filter((a) => a.ok === 0).length === n, 'try ' + n); }
  now = getOrder(id);
  assert.deepEqual([now.paymentStatus, now.pdfStatus, now.status], ['paid', 'failed', 'paid']);
  assert.ok((await admin.get('/admin')).text.includes(`${id}</a>: The files could not be made`), 'listed under "needs your attention"');
  const job = orderJobs(id).find((j) => j.status === 'failed');
  assert.match(said(await admin.post(`/admin/order/${id}/retry`, { job: job.id })), /Trying again/);
  await until(() => getOrder(id).status === 'delivered', 'delivery after the retry');
  assert.equal(getOrder(id).pdfStatus, 'completed');
  assert.equal(sent.filter((m) => m.to === o.email && m.attachments).length, 1);
  assert.equal(paymentEvents(id).length, 1, 'nobody had to pay again');
  assert.equal((await call('GET', orderUrl)).status, 200);
});

test('an email that fails: payment and files stay, it is not called sent, and it can be sent again', async () => {
  failEmail = 1; failWith = () => Object.assign(new Error('550 mailbox person@example.com unavailable'), { permanent: true });
  const { id, o } = await order();
  await paysera(o);
  await until(() => getOrder(id).emailStatus === 'failed', 'the email to fail');
  let now = getOrder(id);
  assert.deepEqual([now.paymentStatus, now.pdfStatus, now.emailStatus, now.status, now.deliveredAt], ['paid', 'completed', 'failed', 'files ready', undefined]);
  const a = orderAttempts(id).find((x) => x.name === 'delivery');
  assert.ok(a.started_at && a.finished_at && a.ok === 0);
  assert.equal(a.error, '550 mailbox [email] unavailable', 'the reason is kept, without the address');
  const files = rendered, job = orderJobs(id).find((j) => j.name === 'delivery');
  await Promise.all([1, 2, 3].map(() => admin.post(`/admin/order/${id}/retry`, { job: job.id }))); // pressed three times
  await until(() => getOrder(id).emailStatus === 'sent', 'the email');
  await new Promise((ok) => setTimeout(ok, 100));
  now = getOrder(id);
  assert.equal(now.status, 'delivered');
  assert.equal(sent.filter((m) => m.to === o.email).length, 1, 'one email, not three');
  assert.equal(rendered, files, 'the files were not made again');
  // A passing problem is tried again by itself.
  failEmail = 1; failWith = () => new Error('421 busy');
  const b = await order();
  await paysera(b.o);
  await until(() => orderAttempts(b.id).some((x) => x.ok === 0), 'the first try');
  assert.equal(orderJobs(b.id).find((j) => j.name === 'delivery').status, 'queued');
  // Cut off while sending: it may have arrived, so it is never repeated by itself.
  failEmail = 1; failWith = () => Object.assign(new Error('connection lost'), { uncertain: true });
  const c = await order();
  await paysera(c.o);
  await until(() => getOrder(c.id).emailStatus === 'failed', 'the uncertain email');
  const lost = orderJobs(c.id).find((j) => j.name === 'delivery');
  assert.match(lost.last_error, /may or may not have arrived/);
  // You send it yourself: the order is delivered, but the email is still not called sent.
  await admin.post(`/admin/order/${c.id}/dismiss`, { job: lost.id });
  assert.deepEqual([getOrder(c.id).status, getOrder(c.id).emailStatus], ['delivered', 'failed']);
  assert.ok(!(await admin.get('/admin?show=attention')).text.includes(c.id));
});

test('work that was running when the server stopped is found again', async () => {
  const { recoverJobs } = await import('./jobs.mjs');
  const { id, o } = await order();
  saveOrder({ ...o, paymentStatus: 'paid', paidAt: new Date().toISOString(), status: 'paid' });
  const stuck = (kind, name) => transaction((db) => Number(db.prepare("INSERT INTO jobs (order_id, kind, name, status, attempts, max_attempts, run_at, created_at, created_by, started_at, worker) VALUES (?,?,?,'running',1,3,'2020','2020','test','2020-01-01','999999-dead')").run(id, kind, name).lastInsertRowid));
  const f = stuck('files', 'files'), e = stuck('email', 'payment-received');
  assert.equal(recoverJobs(), 2);
  const status = (n) => orderJobs(id).find((j) => j.id === n).status;
  assert.equal(status(f), 'queued', 'files are simply made again');
  assert.equal(status(e), 'failed', 'an email that may have left waits for you');
  runNow(id);
  await until(() => getOrder(id).pdfStatus === 'completed', 'the files');
});

test('open without payment (PAYMENTS=off): orders come in, nobody is asked to pay on the website, nothing is made yet', async () => {
  const quiet = createApp({ root, env: { ...env, PAYMENTS: 'off' }, port: 0, production: true, payseraKey: async () => paySeraKey, jobs: { render, renderCard, send } });
  const door = createServer(quiet); await new Promise((ok) => door.listen(0, '127.0.0.1', ok));
  try {
    const mine = input(), before = rendered; ip++;
    const r = await call('POST', '/api/order', { body: JSON.stringify(mine), to: door.address().port }), out = r.json();
    assert.equal(r.status, 200, r.text);
    assert.deepEqual([out.payUrl, out.bank], [undefined, undefined], 'no payment page and no bank details, even with Paysera filled in');
    assert.match(out.note, /24 hours/);
    const o = getOrder(out.id);
    assert.deepEqual([o.status, o.paymentStatus, o.payLater], ['awaiting payment', 'pending', true]);
    await until(() => sent.some((m) => m.to === mine.email) && sent.some((m) => m.to === env.SHOP_EMAIL && m.subject.includes(out.id)), 'the emails to the customer and to the shop');
    const mail = sent.filter((m) => m.to === mine.email);
    assert.equal(mail.length, 1); assert.ok(!mail[0].attachments); assert.doesNotMatch(mail[0].text, /paysera|IBAN|card/i);
    assert.equal(rendered, before, 'no files before the payment is confirmed');
    // You arranged the payment yourself: confirming it in /admin sends the order out.
    await admin.post(`/admin/order/${out.id}/paid`, { provider: 'cash', amount: String(o.amountToPay), sure: '1' });
    await until(() => getOrder(out.id).status === 'delivered', 'the files after the payment');
  } finally { await quiet.stop(); door.close(); }
});

test('open without email (EMAIL=off): the page promises no email, and none is sent even with a mailbox filled in', async () => {
  const off = { ...env, PAYMENTS: 'off', EMAIL: 'off' };
  const mute = createApp({ root, env: off, port: 0, production: true, payseraKey: async () => paySeraKey, jobs: { render, renderCard, send } });
  const door = createServer(mute); await new Promise((ok) => door.listen(0, '127.0.0.1', ok));
  let out;
  try { ip++; out = (await call('POST', '/api/order', { body: JSON.stringify(input()), to: door.address().port })).json(); } finally { await mute.stop(); door.close(); }
  assert.deepEqual([out.ok, out.noEmail, Boolean(getOrder(out.id))], [true, true, true]);
  // (The other shop in this file has email and shares the list of work, so the sending is asked for directly.)
  const { emailHandler } = await import('./emails.mjs');
  let left = 0;
  const work = emailHandler({ root, env: off, send: async () => { left++; return { sent: true }; } });
  await assert.rejects(work({ id: 1, order_id: out.id, name: 'shop-new-order' }), (e) => e.permanent && /not set up/.test(e.message));
  assert.equal(left, 0);
});

test('bank transfer: only a signed-in person who saw the money can confirm it, once', async () => {
  const cfg = join(root, 'src', 'shop-config.js'), old = readFileSync(cfg, 'utf8');
  writeFileSync(cfg, old.replace("accountHolder: ''", "accountHolder: 'Test Holder'").replace("iban: ''", "iban: 'XK051212012345678906'"));
  const pay = env.PAYSERA_PROJECT_ID; env.PAYSERA_PROJECT_ID = '';
  try {
    const { id, o, bank, payUrl, orderUrl } = await order({ format: 'print', address: '1 Test Street', quantity: 50 });
    assert.deepEqual([payUrl, bank.reference, bank.amount, o.status], [undefined, id, o.amountToPay, 'awaiting bank transfer']);
    await until(() => sent.some((m) => m.to === o.email && /how to pay/.test(m.subject)), 'the bank details');
    assert.ok((await call('GET', orderUrl)).text.includes('XK051212012345678906'));
    const good = { provider: 'bank', amount: String(o.amountToPay).replace('.', ','), reference: 'TRX-1', sure: '1' }, url = `/admin/order/${id}/paid`;
    for (const [what, r] of [
      ['not signed in', await call('POST', url, { body: new URLSearchParams(good).toString() })],
      ['no form key', await call('POST', url, { body: new URLSearchParams(good).toString(), headers: { cookie: admin.cookie } })],
      ['from another website', await admin.post(url, good, { origin: 'https://evil.example' })],
      ['not ticked', await admin.post(url, { ...good, sure: '' })],
      ['no reference', await admin.post(url, { ...good, reference: '' })],
      ['too little', await admin.post(url, { ...good, amount: '1' })],
      ['no amount', await admin.post(url, { ...good, amount: 'yes' })],
      ['through the status list', await admin.post(`/admin/order/${id}/status`, { status: 'paid' })],
      ['printing before paying', await admin.post(`/admin/order/${id}/status`, { status: 'printing' })],
      ['files before paying', await admin.post(`/admin/order/${id}/files`, {})]
    ]) { assert.ok(r.status >= 300, what); assert.equal(getOrder(id).paymentStatus, 'pending', what); assert.equal(orderJobs(id).filter((j) => j.kind === 'files').length, 0, what); }
    assert.throws(() => enqueue(id, 'files', 'files'), /only made for paid orders/, 'the database itself refuses');
    const both = await Promise.all([admin.post(url, good), admin.post(url, good)]);
    assert.deepEqual(both.map(said).map((m) => /^Payment confirmed/.test(m)).sort(), [false, true], 'pressed twice, confirmed once');
    await until(() => getOrder(id).status === 'ready to print' && getOrder(id).emailStatus === 'sent', 'the print files');
    const [e] = paymentEvents(id);
    assert.deepEqual([e.provider, e.reference, e.recorded_by, e.amount_cents], ['bank', 'TRX-1', 'admin', Math.round(o.amountToPay * 100)]);
    assert.ok(sent.some((m) => m.to === 'owner@example.com' && m.subject.includes(id) && m.attachments), 'the print files go to you');
    assert.ok(sent.some((m) => m.to === o.email && /payment has arrived/.test(m.subject)));
    assert.ok(!sent.some((m) => m.to === o.email && m.attachments), 'print files never go to the customer');
    // The same transfer cannot pay for a second order.
    const second = await order({ format: 'print', address: '1 Test Street', quantity: 50 });
    assert.match(said(await admin.post(`/admin/order/${second.id}/paid`, { ...good, amount: '9999' })), /already used/);
    assert.equal(getOrder(second.id).paymentStatus, 'pending');
  } finally { env.PAYSERA_PROJECT_ID = pay; writeFileSync(cfg, old); }
});

test('a refund is written down, closes the downloads, and paid orders can never become unpaid', async () => {
  const { id, o, orderUrl } = await order();
  await paysera(o);
  await until(() => getOrder(id).status === 'delivered', 'delivery');
  const file = `${orderUrl}/invitation.pdf`;
  assert.equal((await call('GET', file)).status, 200);
  assert.throws(() => saveOrder({ ...getOrder(id), paymentStatus: 'pending' }), /cannot go back to unpaid/);
  assert.throws(() => saveOrder({ ...getOrder(id), paidAt: null }), /payment date/);
  assert.throws(() => saveOrder({ ...getOrder(id), paymentStatus: 'maybe' }), /CHECK/);
  assert.match(said(await admin.post(`/admin/order/${id}/refund`, { amount: '1', sure: '1' })), /partly/);
  assert.equal(getOrder(id).paymentStatus, 'paid');
  assert.match(said(await admin.post(`/admin/order/${id}/refund`, { amount: '99999', sure: '1' })), /not more than/);
  await admin.post(`/admin/order/${id}/refund`, { amount: (o.amountToPay - 1).toFixed(2), sure: '1', reference: 'R1' });
  assert.equal(getOrder(id).paymentStatus, 'refunded');
  assert.equal((await call('GET', file)).status, 404);
  await paysera(o); // Paysera repeats an old message
  assert.equal(getOrder(id).paymentStatus, 'refunded');
  assert.match(said(await admin.post(`/admin/order/${id}/files`, {})), /not paid/);
});

test('nobody can open another customer\u2019s order or files', async () => {
  const a = await order(), b = await order(), unpaid = await order();
  for (const x of [a, b]) { await paysera(x.o); await until(() => getOrder(x.id).status === 'delivered', 'delivery'); }
  assert.equal((await call('GET', a.orderUrl)).status, 200);
  const mine = await call('GET', `${a.orderUrl}/invitation.pdf`);
  assert.equal(mine.status, 200);
  assert.match(mine.headers['content-disposition'], /^attachment/);
  assert.match(mine.headers['cache-control'], /no-store/);
  assert.equal(mine.headers['referrer-policy'], 'no-referrer');
  const key = a.orderUrl.slice(4), tries = [`/my/${a.id}`, `/my/${b.id}/invitation.pdf`, `/my/${key.slice(0, -1)}${key.endsWith('A') ? 'B' : 'A'}`, '/my/', '/my', `/my/${unpaid.o.accessKey}/invitation.pdf`,
    `${a.orderUrl}/..%2F${b.id}%2Finvitation.pdf`, `${a.orderUrl}/%2e%2e%2f%2e%2e%2f%2e%2e%2fdata%2fshop.db`, `${a.orderUrl}/%E0%A4%A`, `${a.orderUrl}/invitation.pdf/x`, `${a.orderUrl}/nope.pdf`,
    `/orders/files/${a.id}/invitation.pdf`, `/files/${a.id}/invitation.pdf`, `/data/shop.db`, '/.env', '/%2e%2e/data/shop.db', '/..%2f..%2fdata%2fshop.db', `/%6frders/files/${a.id}/invitation.pdf`, `//orders/files/${a.id}/invitation.pdf`];
  for (const path of tries) { ip++; const r = await call('GET', path); assert.ok([400, 403, 404].includes(r.status), `${path} → ${r.status}`); assert.ok(!r.text.includes('Élise'), path); }
  const page = (await call('GET', a.orderUrl)).text;
  for (const secret of [b.id, b.o.email, a.o.email, b.o.accessKey]) assert.ok(!page.includes(secret));
  // Guessing is stopped.
  const from = '10.7.7.7';
  for (let i = 0; i < 20; i++) await call('GET', '/my/' + randomBytes(32).toString('base64url'), { from });
  assert.equal((await call('GET', '/my/' + randomBytes(32).toString('base64url'), { from })).status, 429);
  // Printed orders have a page too, but the print files are only for you.
  const p = await order({ format: 'print', address: '1 Test Street', quantity: 50 });
  await paysera(p.o); await until(() => getOrder(p.id).pdfStatus === 'completed', 'print files');
  assert.equal((await call('GET', `${p.orderUrl}/invitation.pdf`)).status, 404);
});

test('digital letters: guests\u2019 links are random, replies need the couple\u2019s key, guessing is stopped', async () => {
  const { id, o } = await order({ suiteId: 'lettre', colourId: 'own', pieceIds: ['l_bordeaux'], weddingDate: '2028-06-01', ceremony: 'Venue' });
  assert.equal((await call('GET', '/api/lettre?id=' + o.guestKey)).status, 404, 'not before it is paid');
  await paysera(o);
  await until(() => getOrder(id).status === 'delivered', 'the letter');
  const now = getOrder(id), from = '10.6.6.6';
  assert.equal(now.pdfStatus, 'not_needed');
  assert.ok(now.lettreLink.endsWith('?id=' + o.guestKey) && !now.lettreLink.includes(id));
  assert.equal((await call('GET', '/api/lettre?id=' + o.guestKey)).status, 200);
  assert.equal((await call('GET', '/api/lettre?id=' + id)).status, 404, 'the order number opens nothing');
  assert.equal((await call('GET', '/api/wishes?id=' + id)).status, 404);
  const reply = (body) => call('POST', '/api/lettre/rsvp', { from, body: JSON.stringify(body) });
  assert.equal((await reply({ id: o.guestKey, name: 'Zoë', come: 'yes', guests: 2 })).status, 200);
  assert.equal((await reply({ id, name: 'Zoë', come: 'yes' })).status, 404);
  assert.equal((await call('GET', `/api/lettre/replies?id=${o.guestKey}&k=${'0'.repeat(32)}`)).status, 404);
  assert.equal((await call('GET', `/api/lettre/replies?id=${o.guestKey}&k=${now.lettreKey}`)).json().replies[0].name, 'Zoë');
  assert.equal((await call('POST', '/api/lettre/couple', { body: JSON.stringify({ id: o.guestKey, k: 'wrong', thanks: 'hacked' }) })).status, 404);
  assert.equal(getOrder(id).thanks, undefined);
  for (let i = 0; i < 30; i++) await call('GET', `/api/lettre/replies?id=${o.guestKey}&k=${randomBytes(16).toString('hex')}`, { from: '10.5.5.5' });
  assert.equal((await call('GET', `/api/lettre/replies?id=${o.guestKey}&k=${now.lettreKey}`, { from: '10.5.5.5' })).status, 429);
  await admin.post(`/admin/order/${id}/refund`, { amount: String(o.amountToPay), sure: '1' });
  assert.equal((await call('GET', '/api/lettre?id=' + o.guestKey)).status, 404, 'a refunded letter closes');
});

test('/admin: every page and button needs a sign-in, and strangers get nothing', async () => {
  const { id } = await order();
  for (const path of ['/admin', '/admin/', '/Admin', '/admin/stats', '/admin/subscribers', '/admin/subscribers.csv', '/admin/export.csv', `/admin/order/${id}`, `/admin/photo/${id}`, `/admin/files/${id}/invitation.pdf`, '/admin/x']) {
    for (const headers of [{}, { cookie: '__Host-lm_admin=' + 'A'.repeat(43) }, { cookie: '__Host-lm_admin=' + admin.cookie.slice(16, 40) }, { authorization: 'Basic ' + Buffer.from('x:' + PASSWORD).toString('base64') }]) {
      const r = await call('GET', path, { headers });
      assert.equal(r.status, 303, path); assert.match(r.headers.location, /^\/admin\/login/); assert.equal(r.text, '');
    }
  }
  for (const path of ['/admin/backup', '/admin/retry-emails', '/admin/logout', ...['paid', 'refund', 'files', 'email', 'retry', 'dismiss', 'status', 'keep', 'forget', 'letter'].map((a) => `/admin/order/${id}/${a}`)]) {
    assert.equal((await call('POST', path, { body: 'sure=1&amount=9999&reference=x' })).status, 401, path);
    assert.equal((await admin.post(path, { _key: 'wrong', sure: '1' })).status, 403, path + ' without the form key');
    assert.equal((await admin.post(path, {}, { origin: 'null' })).status, 403, path + ' from elsewhere');
    assert.equal((await admin.post(path, {}, { 'sec-fetch-site': 'cross-site' })).status, 403, path);
  }
  assert.equal(getOrder(id).paymentStatus, 'pending');
  assert.equal((await admin.post(`/admin/order/${id}/constructor`)).status, 404);
  assert.equal((await admin.get(`/admin/files/${id}/%2e%2e`)).status, 404);
  assert.equal((await admin.get(`/admin/files/${id}/..%2f..%2f..%2fdata%2fshop.db`)).status, 404);
});

test('/admin: the password, the lock after ten wrong tries, and signing out', async () => {
  const ok = await signIn(PASSWORD, '10.8.0.1');
  const cookie = String(ok.headers['set-cookie']);
  for (const need of ['__Host-lm_admin=', 'HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) assert.ok(cookie.includes(need), need);
  const db = new DatabaseSync(join(root, 'data', 'shop.db'));
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM admin_sessions').all()).includes(ok.cookie.split('=')[1]), 'the database does not hold the key itself');
  // Too old, or unused for too long: signed out.
  const status = async () => (await call('GET', '/admin', { headers: { cookie: ok.cookie } })).status;
  assert.equal(await status(), 200);
  const newest = db.prepare('SELECT token_hash FROM admin_sessions ORDER BY created_at DESC, rowid DESC').get().token_hash;
  db.prepare('UPDATE admin_sessions SET last_seen_at = last_seen_at - ? WHERE token_hash = ?').run(2.1 * 3600e3, newest);
  assert.equal(await status(), 303, 'after two hours without use');
  db.close();
  const again = await signIn(PASSWORD, '10.8.0.1');
  const key = (await call('GET', '/admin', { headers: { cookie: again.cookie } })).text.match(/name="_key" value="([\w-]+)"/)[1];
  assert.equal((await call('POST', '/admin/logout', { body: '_key=' + key, headers: { cookie: again.cookie } })).status, 303);
  assert.equal((await call('GET', '/admin', { headers: { cookie: again.cookie } })).status, 303, 'the old cookie is worthless');
  for (let i = 0; i < 10; i++) assert.equal((await signIn('wrong ' + i, '10.8.0.2')).status, 401);
  assert.equal((await signIn(PASSWORD, '10.8.0.2')).status, 429, 'locked, even with the right password');
  assert.equal((await signIn(PASSWORD, '10.8.0.3')).status, 303, 'other people are not');
  const r = await call('POST', '/admin/login', { from: '10.8.0.4', body: new URLSearchParams({ username: USER, password: PASSWORD, next: '//evil.example' }).toString() });
  assert.equal(r.headers.location, '/admin', 'never sent on to another website');
  for (let i = 0; i < 12; i++) assert.equal((await signIn('', '10.8.0.5')).status, 400, 'an empty password is not a wrong try');
  assert.equal((await signIn(PASSWORD, '10.8.0.5', '')).status, 400, 'nor is an empty username');
  assert.equal((await signIn(PASSWORD, '10.8.0.5')).status, 303);
  // The password alone is not enough, and the answer never tells which of the two was wrong.
  const wrongUser = await signIn(PASSWORD, '10.8.0.6', 'manam'), wrongPassword = await signIn('not the password 1', '10.8.0.7', 'manam');
  assert.equal(wrongUser.status, 401); assert.equal(wrongUser.cookie, '');
  assert.equal(wrongUser.text, wrongPassword.text);
  assert.equal((await signIn(PASSWORD, '10.8.0.6', '  owner@example.COM ')).status, 303, 'capital letters and spaces do not matter in the username');
  assert.ok(!(await signIn('x', '10.8.0.8', '"><script>1</script>')).text.includes('<script'), 'what was typed is shown as text');
  for (let i = 0; i < 10; i++) await signIn(PASSWORD, '10.8.0.9', 'guess' + i);
  assert.equal((await signIn(PASSWORD, '10.8.0.9')).status, 429, 'guessing usernames locks too');
  const door = (await call('GET', '/admin/login?next=%2Fadmin%3Fshow%3Dpaid')).text;
  assert.match(door, /name="next" value="\/admin\?show=paid"/);
  assert.match(door, /<label for="username">/); assert.match(door, /<label for="password">/);
  assert.ok(!door.toLowerCase().includes(USER.toLowerCase()), 'the page does not give the username away');
  assert.ok(!door.includes('<script'), 'the admin page allows no scripts, so the sign-in must work without');
});

test('customers\u2019 words are shown as words, on the page and in the spreadsheet', async () => {
  const { id } = await order({ name1: '<script>alert(1)</script>', notes: '=HYPERLINK("http://evil")', fullName: '"><img src=x>', phone: '+383 44 123 456' });
  const page = (await admin.get('/admin/order/' + id));
  assert.ok(!page.text.includes('<script>') && !page.text.includes('<img src=x>'));
  assert.match(page.headers['content-security-policy'], /default-src 'none'/);
  const csv = (await admin.get('/admin/export.csv')).text;
  assert.ok(csv.includes("'=HYPERLINK") && csv.includes(';+383 44 123 456;'));
});

test('a welcome code works once per customer, also after the order has moved on', async () => {
  const { shop } = loadShop(join(root, 'src')), offer = shop.welcomeOffer, email = 'once@example.com';
  const first = await order({ email, promoCode: offer.code }), full = await order();
  assert.ok(first.o.amountToPay < full.o.amountToPay);
  await paysera(first.o); await until(() => getOrder(first.id).status === 'delivered', 'delivery');
  ip++; const r = await place(input({ email: 'Once@Example.com', promoCode: offer.code }));
  assert.equal(r.status, 400); assert.match(r.json().error, /already been used/);
});

test('reading amounts as people type them', () => {
  for (const [text, cents] of [['219,48', 21948], ['219.48', 21948], ['€ 1.219,48', 121948], ['1,219.48', 121948], ['1.219', 121900], ['50', 5000], ['0,5', 50], ['', null], ['abc', null], ['-5', null]]) assert.equal(parseCents(text), cents, text);
});

test('visitors: only real people count, once a day, and never your own devices', async () => {
  const phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148', origin = 'https://shop.example';
  writeFileSync(join(root, 'dist', 'suite-champagne.html'), '<html></html>'); writeFileSync(join(root, 'dist', 'order.html'), '<html></html>'); writeFileSync(join(root, 'dist', 'digital-letters.html'), '<html></html>');
  const seen = (from, body, headers = {}) => call('POST', '/api/seen', { from, body: typeof body === 'string' ? body : JSON.stringify(body), headers: { origin, 'user-agent': phone, ...headers } });
  const { statsSummary } = await import('./stats.mjs'), now = () => { const s = statsSummary(root); return [s.visitors, s.design, s.form, s.views]; };
  // Fetching pages, as robots do, counts nothing.
  for (const path of ['/', '/suite-champagne.html', '/order.html']) assert.equal((await call('GET', path, { from: '10.5.0.1', headers: { 'user-agent': phone } })).status, 200);
  assert.deepEqual(now(), [0, 0, 0, 0]);
  // One person: home, a design, the form. Then a second one who starts a digital letter.
  for (const page of ['', 'suite-champagne.html', 'order.html', 'order.html']) assert.equal((await seen('10.5.0.2', { page, utm: page ? '' : 'TikTok' })).status, 204);
  assert.deepEqual(now(), [1, 1, 1, 4]);
  await seen('10.5.0.3', { page: 'digital-letters.html', from: 'https://shop.example/' }, { 'user-agent': phone + ' Instagram 350.0' });
  assert.deepEqual(now(), [2, 2, 1, 5]);
  await seen('10.5.0.3', { page: 'digital-letters.html', form: true }, { 'user-agent': phone + ' Instagram 350.0' });
  assert.deepEqual(now(), [2, 2, 2, 5]);
  assert.deepEqual(statsSummary(root).sources.map((r) => [r.source, r.visits]).sort(), [['instagram', 1], ['tiktok', 1]]);
  // Not counted: robots, other websites, unknown pages, broken messages, too much, and your own device.
  await seen('10.5.0.4', { page: '' }, { 'user-agent': 'Googlebot/2.1' });
  await seen('10.5.0.5', { page: '' }, { origin: 'https://evil.example' });
  for (const page of ['nothing.html', '../data/shop.db', 'lettre.html', '<b>']) await seen('10.5.0.6', { page });
  for (const body of ['{broken', 'null', '[]', '"x"', 'x'.repeat(5000)]) assert.equal((await seen('10.5.0.7', body)).status, 204);
  const own = (await admin.get('/admin')).headers['set-cookie'].find((c) => c.startsWith('lm_own=1'));
  for (const need of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) assert.ok(own.includes(need), need);
  await seen('10.5.0.8', { page: '' }, { cookie: 'a=b; ' + own.split(';')[0] });
  assert.ok(!(await call('GET', '/admin/login')).headers['set-cookie'], 'a stranger at the door is not marked as yours');
  assert.deepEqual(now(), [2, 2, 2, 5]);
  const page = (await admin.get('/admin/stats')).text;
  for (const need of ['The way to an order', 'Placed an order', 'real people', 'tiktok']) assert.ok(page.includes(need), need);
  assert.ok(!page.includes('NaN') && !page.includes('undefined'));
});

test('the log holds no passwords, addresses, links or customers', () => {
  const all = logged.join('\n');
  assert.ok(all.includes('payment_confirmed') && all.includes('files_failed') && all.includes('email_failed') && all.includes('admin_wrong_sign_in') && all.includes('payment_message_refused'));
  const secrets = [PASSWORD, env.PAYSERA_PASSWORD, env.SMTP_PASS, env.ADMIN_PASSWORD_HASH, 'XK051212012345678906', 'Test Customer', '1 Test Street', 'owner@example.com', '@example.com'];
  for (const o of listOrders()) secrets.push(o.accessKey, o.guestKey, ...(o.lettreKey ? [o.lettreKey] : []));
  for (const s of secrets) assert.ok(!all.includes(s), 'found in the log: ' + String(s).slice(0, 12));
  for (const line of logged) assert.doesNotThrow(() => JSON.parse(line), line);
});
