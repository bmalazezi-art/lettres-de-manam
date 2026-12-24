// Tests the privacy clean-up on made-up orders in a throwaway folder; never touches the real shop.
//   npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openDb, saveOrder, getOrder, backupDb } from './db.mjs';
import { dueAt, cleanupPlan, runCleanup, cleanOrder } from './cleanup.mjs';
import { openWishLibrary } from './wishes.mjs';
import { deliverOrder } from './deliver.mjs';

const root = mkdtempSync(join(tmpdir(), 'lm-cleanup-'));
const NOW = Date.parse('2028-01-15T12:00:00Z'), DAY = 86400e3;
const ago = (d) => new Date(NOW - d * DAY).toISOString();
const SECRET = 'ZQXSECRETGUEST';
const order = (id, x) => ({ id, suiteId: 'valmont', suite: 'Valmont', pieceIds: ['place'], pieces: ['Place cards'], quantity: 50, amountToPay: 120, currency: 'EUR', format: 'print', submittedAt: ago(200), paidAt: ago(200),
  fullName: 'Test Customer', email: 'test@example.com', address: '1 Test Street', country: 'France', name1: SECRET, guestList: SECRET + ' - 1', addresses: SECRET + '\n2 Road', aNewFieldAddedLater: SECRET, ...x });
const files = (id) => { const d = join(root, 'orders', 'files', id); mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'a.pdf'), SECRET); return d; };
const db = openDb(root);
db.exec('CREATE TABLE rsvps (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, created_at TEXT NOT NULL, name TEXT NOT NULL, attending INTEGER NOT NULL, guests INTEGER, diet TEXT, song TEXT, note TEXT)');
const reply = (id) => db.prepare('INSERT INTO rsvps (order_id, created_at, name, attending) VALUES (?,?,?,1)').run(id, ago(300), SECRET);
const replies = (id) => db.prepare('SELECT COUNT(*) AS n FROM rsvps WHERE order_id = ?').get(id).n;
test.after(() => rmSync(root, { recursive: true, force: true }));

test('the clock starts at the right moment', () => {
  assert.equal(dueAt(order('LM-A1', { status: 'ready to print', deliveredAt: ago(300) })), null, 'files made long ago but not posted');
  assert.equal(dueAt(order('LM-A2', { status: 'printing', shippedAt: ago(300) })), null, 'being reprinted');
  for (const status of ['paid', 'awaiting payment', 'cancelled', 'files ready, email not sent (x)']) assert.equal(dueAt(order('LM-A3', { status, format: 'digital', deliveredAt: ago(300) })), null, status);
  assert.ok(dueAt(order('LM-A4', { status: 'shipped', shippedAt: ago(84) })) > NOW);
  assert.ok(dueAt(order('LM-A5', { status: 'completed', shippedAt: ago(86), receivedAt: ago(2) })) <= NOW, 'ticking it off late does not delay it');
  assert.ok(dueAt(order('LM-A6', { status: 'delivered', format: 'digital', deliveredAt: ago(86) })) <= NOW);
  assert.equal(dueAt(order('LM-A7', { status: 'shipped', shippedAt: ago(300), keepForReprint: true })), null);
  const letter = (x) => dueAt(order('LM-A8', { suiteId: 'lettre', format: 'digital', status: 'delivered', deliveredAt: ago(500), ...x }));
  assert.equal(letter({ weddingDate: '2027-01-15' }), Date.parse('2028-01-15T00:00:00Z'));
  assert.ok(letter({ weddingDate: '2027-01-16' }) > NOW);
  assert.ok(letter({ weddingDate: '2020-01-01', deliveredAt: ago(1) }) > NOW, 'a mistyped past date does not delete a new letter');
  for (const weddingDate of ['', undefined, 'soon', '2027-99-99']) assert.equal(letter({ weddingDate }), null);
});

test('deletes what is due everywhere, and nothing else', () => {
  mkdirSync(join(root, 'orders', 'photos'), { recursive: true });
  writeFileSync(join(root, 'orders', 'photos', 'LM-DUE1.jpg'), SECRET);
  saveOrder(order('LM-DUE1', { status: 'shipped', shippedAt: ago(90), photoFile: 'photos/LM-DUE1.jpg' }));
  saveOrder(order('LM-DUE2', { suiteId: 'lettre', status: 'delivered', format: 'digital', weddingDate: '2026-12-01', deliveredAt: ago(500), lettreKey: 'k', lettrePhotos: ['x.jpg'] }));
  saveOrder(order('LM-STAY', { status: 'shipped', shippedAt: ago(10), name1: 'STAYNAME', guestList: 'STAYNAME - 1' }));
  const f1 = files('LM-DUE1'), fs = files('LM-STAY');
  const lp = join(root, 'orders', 'lettre', 'LM-DUE2'); mkdirSync(lp, { recursive: true }); writeFileSync(join(lp, 'x.jpg'), SECRET);
  const old = join(root, 'orders', 'imported-to-database'); mkdirSync(old, { recursive: true });
  writeFileSync(join(old, 'one.json'), JSON.stringify({ id: 'LM-DUE1', name1: SECRET })); writeFileSync(join(old, 'two.json'), JSON.stringify({ id: 'LM-STAY' }));
  reply('LM-DUE2'); reply('LM-STAY');
  const backup = backupDb();

  assert.deepEqual(cleanupPlan(root, { now: NOW }).due.map((x) => x.order.id).sort(), ['LM-DUE1', 'LM-DUE2']);
  assert.ok(existsSync(f1), 'looking at the plan deletes nothing');
  const r = runCleanup(root, { now: NOW });
  assert.deepEqual([r.done.sort(), r.backups, r.problems], [['LM-DUE1', 'LM-DUE2'], 1, []]);

  for (const id of ['LM-DUE1', 'LM-DUE2']) assert.ok(!JSON.stringify(getOrder(id)).includes(SECRET), id);
  for (const p of [f1, lp, join(root, 'orders', 'photos', 'LM-DUE1.jpg'), join(old, 'one.json')]) assert.ok(!existsSync(p), p);
  const kept = getOrder('LM-DUE1');
  assert.deepEqual([kept.fullName, kept.amountToPay, kept.address, kept.paidAt], ['Test Customer', 120, '1 Test Street', ago(200)]);
  assert.equal(getOrder('LM-DUE2').lettreKey, undefined, 'the letter link and replies page stop working');
  assert.equal(replies('LM-DUE2'), 0);

  assert.equal(getOrder('LM-STAY').guestList, 'STAYNAME - 1');
  assert.ok(existsSync(join(fs, 'a.pdf')) && existsSync(join(old, 'two.json')));
  assert.equal(replies('LM-STAY'), 1);

  const b = new DatabaseSync(backup);
  assert.ok(!b.prepare('SELECT data FROM orders WHERE id = ?').get('LM-DUE1').data.includes(SECRET));
  assert.ok(b.prepare('SELECT data FROM orders WHERE id = ?').get('LM-STAY').data.includes('STAYNAME'));
  b.close();

  // no trace of the deleted names left in the database files themselves
  db.prepare('DELETE FROM rsvps WHERE order_id = ?').run('LM-STAY');
  saveOrder({ ...getOrder('LM-STAY'), addresses: '', aNewFieldAddedLater: '' });
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  for (const f of readdirSync(join(root, 'data')).filter((x) => x.startsWith('shop.db'))) assert.ok(!readFileSync(join(root, 'data', f)).includes(SECRET), f);

  assert.deepEqual(runCleanup(root, { now: NOW }), { done: [], wishesClosed: [], backups: 0, problems: [] }, 'a second run does nothing');
});

test('a cleaned order cannot be printed again, and odd order numbers are refused', async () => {
  await assert.rejects(deliverOrder(root, {}, 'LM-DUE1'), /deleted under the privacy policy/);
  saveOrder(order('../x', { status: 'shipped', shippedAt: ago(90) }));
  assert.throws(() => cleanOrder(root, '../x', NOW), /Unexpected order number/);
});

test('a Wish Library outlives the printed wording, then closes with its wishes', () => {
  db.exec('CREATE TABLE IF NOT EXISTS wishes (id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL, created_at TEXT NOT NULL, name TEXT NOT NULL, drawer TEXT, wish TEXT NOT NULL)');
  const o = order('LM-WISH', { status: 'shipped', shippedAt: ago(90), weddingDate: '2027-09-25', pieceIds: ['wishcards', 'wishsign'] });
  openWishLibrary(o, 'https://shop.example', NOW - 90 * DAY);
  assert.equal(o.wishUntil, '2028-09-25');
  saveOrder(o);
  db.prepare('INSERT INTO wishes (order_id, created_at, name, wish) VALUES (?,?,?,?)').run('LM-WISH', ago(1), SECRET, SECRET);
  const backup = backupDb();
  runCleanup(root, { now: NOW });
  const kept = getOrder('LM-WISH');
  assert.ok(kept.cleanedAt && !kept.guestList && kept.wishKey && kept.wishNames === `${SECRET} & undefined`.replace(' & undefined', ''), 'wording gone, the library still open');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM wishes WHERE order_id = ?').get('LM-WISH').n, 1);
  const LATER = Date.parse('2028-09-26T12:00:00Z');
  const r = runCleanup(root, { now: LATER });
  assert.deepEqual(r.wishesClosed, ['LM-WISH']);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM wishes WHERE order_id = ?').get('LM-WISH').n, 0);
  assert.equal(getOrder('LM-WISH').wishKey, undefined);
  const b = new DatabaseSync(backup);
  assert.equal(b.prepare('SELECT COUNT(*) AS n FROM wishes WHERE order_id = ?').get('LM-WISH').n, 0, 'gone from the backup too');
  b.close();
});
