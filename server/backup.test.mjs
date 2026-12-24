// Tests that backups can really be put back, and that a database from before the update keeps its orders.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { spawnSync } from 'node:child_process';
import { openDb, closeDb, saveOrder, getOrder, listOrders, backupDb, verifyBackup, restoreBackup } from './db.mjs';
import { confirmPayment, paymentEvents } from './payments.mjs';
import { orderJobs } from './jobs.mjs';
console.log = () => {};
const folders = [];
const fresh = () => { closeDb(); const d = mkdtempSync(join(tmpdir(), 'lm-backup-')); folders.push(d); return d; };
test.after(() => { closeDb(); folders.forEach((d) => rmSync(d, { recursive: true, force: true })); });
const order = (id, x) => ({ id, suiteId: 'valmont', suite: 'Valmont', status: 'awaiting payment', paymentStatus: 'pending', amountToPay: 100.5, currency: 'EUR', format: 'digital', submittedAt: '2026-12-01T10:00:00.000Z', name1: 'Élise', email: 'a@example.com', ...x });

test('a backup put back has every order, payment and job, and the shop goes on from there', () => {
  const root = fresh();
  openDb(root);
  saveOrder(order('LM-1')); saveOrder(order('LM-2'));
  confirmPayment('LM-1', { provider: 'bank', reference: 'T1', amountCents: 10050, currency: 'EUR', by: 'admin' });
  const file = backupDb();
  assert.deepEqual(verifyBackup(file), { orders: 2, version: 1 });
  // After the backup things go wrong.
  saveOrder(order('LM-3')); saveOrder({ ...getOrder('LM-2'), name1: 'Damaged' });
  assert.throws(() => { const other = new DatabaseSync(join(root, 'data', 'shop.db')); try { other.prepare('SELECT * FROM orders').get(); restoreBackup(root, file); } finally { other.close(); } }, /still running/, 'refused while the shop is running');
  openDb(root); assert.ok(getOrder('LM-3'), 'the refusal changed nothing');

  const r = restoreBackup(root, file);
  assert.equal(r.orders, 2);
  openDb(root);
  assert.deepEqual(listOrders().map((o) => o.id).sort(), ['LM-1', 'LM-2']);
  assert.equal(getOrder('LM-2').name1, 'Élise');
  assert.equal(getOrder('LM-1').paymentStatus, 'paid');
  assert.equal(paymentEvents('LM-1')[0].reference, 'T1');
  assert.deepEqual(orderJobs('LM-1').map((j) => [j.kind, j.status]), [['files', 'queued']], 'work that was waiting still waits');
  assert.equal(confirmPayment('LM-1', { provider: 'bank', reference: 'T1', amountCents: 10050, currency: 'EUR', by: 'admin' }), 'already');
  // What was replaced is kept, so a restore can be undone.
  assert.equal(verifyBackup(r.kept).orders, 3);
});

test('a damaged backup is noticed and never put back', () => {
  const root = fresh();
  openDb(root);
  for (let i = 0; i < 60; i++) saveOrder(order('LM-' + i, { notes: 'x'.repeat(3000) }));
  const file = backupDb(), bytes = readFileSync(file);
  bytes.fill(0x5a, 4096 * 6, 4096 * 12);
  const bad = join(root, 'bad.db'); writeFileSync(bad, bytes);
  assert.throws(() => verifyBackup(bad));
  assert.throws(() => restoreBackup(root, bad));
  writeFileSync(bad, 'not a database at all, but long enough to look at'.repeat(100));
  assert.throws(() => restoreBackup(root, bad));
  openDb(root);
  assert.equal(listOrders().length, 60, 'the shop still has its orders');
});

test('npm run restore: checks, restores and explains', () => {
  const root = fresh();
  openDb(root); saveOrder(order('LM-1')); const file = backupDb(); saveOrder(order('LM-2')); closeDb();
  const run = (...args) => spawnSync(process.execPath, ['--no-warnings', join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'restore.mjs'), ...args], { env: { ...process.env, SHOP_ROOT: root }, encoding: 'utf8' });
  assert.match(run('--check', file).stdout, /complete: 1 order/);
  assert.match(run(file).stdout, /Restored: 1 order/);
  assert.equal(run('nothing.db').status, 1);
  openDb(root); assert.equal(listOrders().length, 1);
});

test('a database from before this update keeps every order and gets the right statuses', () => {
  const root = fresh();
  mkdirSync(join(root, 'data'));
  const old = new DatabaseSync(join(root, 'data', 'shop.db'));
  old.exec(`CREATE TABLE orders (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, status TEXT NOT NULL, paid_at TEXT, shipped_at TEXT, format TEXT, suite TEXT, colourway TEXT, quantity INTEGER, amount REAL, shipping REAL, currency TEXT, full_name TEXT, email TEXT, country TEXT, tracking TEXT, data TEXT NOT NULL)`);
  const add = (id, status, x = {}) => old.prepare('INSERT INTO orders (id, created_at, status, data) VALUES (?,?,?,?)').run(id, '2026-12-01', status, JSON.stringify({ id, status, submittedAt: '2026-12-01', suiteId: 'valmont', ...x }));
  add('A', 'awaiting payment'); add('B', 'paid (TEST payment)', { paidAt: '2026-12-02', paysera: { test: '1' } }); add('C', 'delivered', { paidAt: '2026-12-02', deliveredAt: '2026-12-02', files: [{ file: 'x.pdf' }] });
  add('D', 'files ready, email not sent (x)', { paidAt: '2026-12-02', deliveredAt: '2026-12-02' }); add('E', 'CHECK: amount or currency does not match'); add('F', 'shipped', { shippedAt: '2026-12-03' }); add('G', 'delivered', { suiteId: 'lettre', paidAt: '2026-12-02', deliveredAt: '2026-12-02', lettreKey: 'k' });
  old.close();
  openDb(root);
  const s = Object.fromEntries(listOrders().map((o) => [o.id, [o.paymentStatus, o.pdfStatus, o.emailStatus]]));
  assert.deepEqual(s, { A: ['pending', 'pending', 'pending'], B: ['paid', 'pending', 'pending'], C: ['paid', 'completed', 'sent'], D: ['paid', 'completed', 'failed'], E: ['pending', 'pending', 'pending'], F: ['paid', 'pending', 'pending'], G: ['paid', 'not_needed', 'sent'] });
  assert.ok(getOrder('B').paymentTest && /CHECK/.test(getOrder('E').attention) && getOrder('C').status === 'delivered');
  const before = readdirSync(join(root, 'data', 'backups')).filter((f) => f.startsWith('before-update'));
  assert.equal(before.length, 1, 'a copy was made first');
  assert.equal(verifyBackup(join(root, 'data', 'backups', before[0])).version, 0);
  closeDb(); openDb(root);
  assert.equal(readdirSync(join(root, 'data', 'backups')).length, 1, 'the update runs once');
  // An old backup can still be restored: it is brought up to date when the shop starts.
  closeDb(); restoreBackup(root, join(root, 'data', 'backups', before[0])); openDb(root);
  assert.equal(getOrder('C').paymentStatus, 'paid');
  assert.ok(existsSync(join(root, 'data', 'shop.db')));
});
