// The shop's database: one SQLite file, data/shop.db. No separate database server needed.
// Each order is one row. The main facts have their own columns (for sorting, searching and totals),
// and the full order, with the customer's wording, is kept as JSON in `data`.
//
// Three things are tracked apart, so a problem with one never touches the others:
//   paymentStatus  pending · paid · failed · refunded
//   pdfStatus      pending · processing · completed · failed · not_needed (digital letters)
//   emailStatus    pending · processing · sent · failed   (the email that hands over the order)
// `status` stays what it always was: where the order is on its way to the customer.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync, readdirSync, readFileSync, renameSync, unlinkSync, copyFileSync, rmSync } from 'node:fs';
import { join, basename } from 'node:path';
import { randomInt } from 'node:crypto';
import * as log from './log.mjs';

let db = null;
let dataDir = null;

export const SCHEMA_VERSION = 1;

export function openDb(root) {
  if (db) return db;
  dataDir = join(root, 'data');
  mkdirSync(dataDir, { recursive: true });
  db = new DatabaseSync(join(dataDir, 'shop.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS orders (
      id          TEXT PRIMARY KEY,
      created_at  TEXT NOT NULL,
      status      TEXT NOT NULL,
      paid_at     TEXT,
      shipped_at  TEXT,
      format      TEXT,
      suite       TEXT,
      colourway   TEXT,
      quantity    INTEGER,
      amount      REAL,
      shipping    REAL,
      currency    TEXT,
      full_name   TEXT,
      email       TEXT,
      country     TEXT,
      tracking    TEXT,
      data        TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS orders_created ON orders(created_at);
    CREATE INDEX IF NOT EXISTS orders_status  ON orders(status);
    CREATE INDEX IF NOT EXISTS orders_email   ON orders(email);
  `);
  migrate();
  importOldJsonOrders(root);
  return db;
}

// Closes the database (tests, and before a restore).
export function closeDb() {
  if (db) db.close();
  db = null;
}

// ---- Everything inside `fn` is saved together, or not at all. `fn` must not wait for anything (no await).
let depth = 0;
export function transaction(fn) {
  if (depth) return fn(db); // already inside one
  db.exec('BEGIN IMMEDIATE');
  depth++;
  try {
    const out = fn(db);
    if (out && typeof out.then === 'function') throw new Error('A transaction cannot wait for anything');
    db.exec('COMMIT');
    return out;
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch { /* already rolled back */ }
    throw e;
  } finally { depth--; }
}

// ---- Changes to the database's structure. Each step runs once; PRAGMA user_version remembers where we are.
function migrate() {
  const version = db.prepare('PRAGMA user_version').get().user_version;
  if (version > SCHEMA_VERSION) throw new Error(`data/shop.db was made by a newer version of the shop (${version}). Update the code first.`);
  if (version === SCHEMA_VERSION) return;
  const hasOrders = db.prepare('SELECT COUNT(*) AS n FROM orders').get().n > 0;
  if (hasOrders) log.info('database_backup_before_update', { file: basename(backupDb('before-update')) });
  transaction(() => {
    if (version < 1) migrateTo1();
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
  log.info('database_updated', { from: version, to: SCHEMA_VERSION });
}

function migrateTo1() {
  db.exec(`
    ALTER TABLE orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid','failed','refunded'));
    ALTER TABLE orders ADD COLUMN pdf_status     TEXT NOT NULL DEFAULT 'pending' CHECK (pdf_status IN ('pending','processing','completed','failed','not_needed'));
    ALTER TABLE orders ADD COLUMN email_status   TEXT NOT NULL DEFAULT 'pending' CHECK (email_status IN ('pending','processing','sent','failed'));
    ALTER TABLE orders ADD COLUMN attention      TEXT;
    ALTER TABLE orders ADD COLUMN request_key    TEXT;
    ALTER TABLE orders ADD COLUMN access_key     TEXT;
    ALTER TABLE orders ADD COLUMN guest_key      TEXT;

    CREATE INDEX orders_payment ON orders(payment_status);
    CREATE UNIQUE INDEX orders_request ON orders(request_key) WHERE request_key IS NOT NULL;
    CREATE UNIQUE INDEX orders_access  ON orders(access_key)  WHERE access_key IS NOT NULL;
    CREATE UNIQUE INDEX orders_guest   ON orders(guest_key)   WHERE guest_key IS NOT NULL;

    -- Everything that ever happened to an order's payment. Rows are only added, never changed.
    CREATE TABLE payments (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id     TEXT NOT NULL REFERENCES orders(id),
      at           TEXT NOT NULL,
      event        TEXT NOT NULL CHECK (event IN ('paid','pending','failed','refused','extra','refunded','partly_refunded')),
      provider     TEXT NOT NULL,          -- paysera, bank, cash, other
      reference    TEXT,                   -- Paysera's request number, or the bank's transaction number
      amount_cents INTEGER,
      currency     TEXT,
      test         INTEGER NOT NULL DEFAULT 0,
      recorded_by  TEXT NOT NULL,          -- paysera or admin
      detail       TEXT
    );
    CREATE INDEX payments_order ON payments(order_id);
    -- One bank transfer or Paysera payment can pay for one order, once.
    CREATE UNIQUE INDEX payments_once ON payments(provider, reference) WHERE event = 'paid' AND reference IS NOT NULL;

    -- Work to do after payment: making files and sending emails. Survives a restart.
    CREATE TABLE jobs (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id     TEXT NOT NULL REFERENCES orders(id),
      kind         TEXT NOT NULL CHECK (kind IN ('files','email')),
      name         TEXT NOT NULL,          -- which email; 'files' for files
      status       TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','done','failed','cancelled')),
      attempts     INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL,
      run_at       TEXT NOT NULL,
      created_at   TEXT NOT NULL,
      created_by   TEXT NOT NULL,
      started_at   TEXT,
      finished_at  TEXT,
      worker       TEXT,
      last_error   TEXT,
      payload      TEXT NOT NULL DEFAULT '{}'
    );
    CREATE INDEX jobs_todo  ON jobs(kind, status, run_at);
    CREATE INDEX jobs_order ON jobs(order_id);
    -- The same work can never be waiting or running twice.
    CREATE UNIQUE INDEX jobs_once ON jobs(order_id, kind, name) WHERE status IN ('queued','running');

    -- Every try at a job, with its time and error.
    CREATE TABLE job_attempts (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id      INTEGER NOT NULL REFERENCES jobs(id),
      order_id    TEXT NOT NULL,
      started_at  TEXT NOT NULL,
      finished_at TEXT,
      ok          INTEGER,                 -- 1 worked, 0 failed, empty while running
      error       TEXT,
      detail      TEXT
    );
    CREATE INDEX job_attempts_order ON job_attempts(order_id);

    -- Who is signed in to /admin. Only a scrambled form of each session's key is kept.
    CREATE TABLE admin_sessions (
      token_hash   TEXT PRIMARY KEY,
      csrf         TEXT NOT NULL,
      password_tag TEXT NOT NULL,          -- changing the password signs everyone out
      created_at   INTEGER NOT NULL,
      last_seen_at INTEGER NOT NULL
    );
  `);
  // Older orders: work out the three statuses from what was saved at the time.
  const rows = db.prepare('SELECT data FROM orders').all().map((r) => JSON.parse(r.data));
  for (const o of rows) saveOrder(o);
  // From here on the database itself refuses impossible payment states.
  db.exec(`
    CREATE TRIGGER orders_paid_stays_paid BEFORE UPDATE ON orders
    WHEN (OLD.payment_status = 'paid' AND NEW.payment_status IN ('pending','failed'))
      OR (OLD.payment_status = 'refunded' AND NEW.payment_status <> 'refunded')
    BEGIN SELECT RAISE(ABORT, 'a paid order cannot go back to unpaid'); END;
    CREATE TRIGGER orders_paid_has_date_u BEFORE UPDATE ON orders
    WHEN NEW.payment_status = 'paid' AND NEW.paid_at IS NULL
    BEGIN SELECT RAISE(ABORT, 'a paid order needs its payment date'); END;
    CREATE TRIGGER orders_paid_has_date_i BEFORE INSERT ON orders
    WHEN NEW.payment_status = 'paid' AND NEW.paid_at IS NULL
    BEGIN SELECT RAISE(ABORT, 'a paid order needs its payment date'); END;
    CREATE TRIGGER files_only_when_paid BEFORE INSERT ON jobs
    WHEN NEW.kind = 'files' AND (SELECT payment_status FROM orders WHERE id = NEW.order_id) IS NOT 'paid'
    BEGIN SELECT RAISE(ABORT, 'files are only made for paid orders'); END;
  `);
}

const PAID_STATUS = /^(paid|files ready|letter ready|ready to print|printing|shipped|delivered|completed)/;

// Fills in the separate statuses for an order saved before they existed. Newer orders pass through unchanged.
export function withStatuses(o) {
  if (!o.paymentStatus) {
    const paid = Boolean(o.paidAt) || PAID_STATUS.test(o.status || '');
    o.paymentStatus = paid ? 'paid' : 'pending';
    if (paid && !o.paidAt) o.paidAt = o.submittedAt || new Date().toISOString();
    if (/^CHECK/.test(o.status || '') && !o.attention) o.attention = o.status;
    if (/TEST/.test(o.status || '') || (o.paysera && o.paysera.test === '1')) o.paymentTest = true;
  }
  if (!o.pdfStatus) o.pdfStatus = o.suiteId === 'lettre' ? 'not_needed' : o.deliveredAt || (o.files || []).length ? 'completed' : 'pending';
  if (!o.emailStatus) o.emailStatus = /email not sent/.test(o.status || '') ? 'failed' : o.deliveredAt ? 'sent' : 'pending';
  return o;
}

const columns = (o) => ({
  id: o.id,
  created_at: o.submittedAt || new Date().toISOString(),
  status: o.status || 'received',
  paid_at: o.paidAt || null,
  shipped_at: o.shippedAt || null,
  format: o.format || 'print',
  suite: o.suite || null,
  colourway: o.colourway || null,
  quantity: Number(o.quantity) || null,
  amount: o.amountToPay == null ? null : Number(o.amountToPay),
  shipping: Number(o.shippingCost) || 0,
  currency: o.currency || 'EUR',
  full_name: o.fullName || null,
  email: o.email || null,
  country: o.country || null,
  tracking: o.tracking || null,
  payment_status: o.paymentStatus,
  pdf_status: o.pdfStatus,
  email_status: o.emailStatus,
  attention: o.attention || null,
  request_key: o.requestKey || null,
  access_key: o.accessKey || null,
  guest_key: o.guestKey || null,
  data: JSON.stringify(o)
});

// Saves a whole order (new or changed).
export function saveOrder(order) {
  const c = columns(withStatuses(order));
  const keys = Object.keys(c);
  db.prepare(`INSERT INTO orders (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})
    ON CONFLICT(id) DO UPDATE SET ${keys.filter((k) => k !== 'id').map((k) => `${k}=excluded.${k}`).join(',')}`)
    .run(...keys.map((k) => c[k]));
  return order;
}

// Saves a brand-new order under a new number. Never overwrites an existing one.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // without I, O, 0 and 1: customers type this into their bank
export const newOrderId = (now = new Date()) => `LM-${now.toISOString().slice(2, 10).replace(/-/g, '')}-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;
export function insertOrder(order) {
  const c = columns(withStatuses(order));
  const keys = Object.keys(c);
  db.prepare(`INSERT INTO orders (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...keys.map((k) => c[k]));
  return order;
}

const parse = (row) => (row ? withStatuses(JSON.parse(row.data)) : null);
export const getOrder = (id) => parse(db.prepare('SELECT data FROM orders WHERE id = ?').get(String(id)));
export const orderByRequestKey = (key) => (key ? parse(db.prepare('SELECT data FROM orders WHERE request_key = ?').get(String(key))) : null);
export const orderByAccessKey = (key) => (key ? parse(db.prepare('SELECT data FROM orders WHERE access_key = ?').get(String(key))) : null);
// Guests' links use a random key. Orders from before that key existed are still found by their number.
export function orderByGuestKey(key) {
  if (!key) return null;
  const o = parse(db.prepare('SELECT data FROM orders WHERE guest_key = ?').get(String(key)));
  if (o) return o;
  const old = getOrder(key);
  return old && !old.guestKey ? old : null;
}

// Reads the newest version of an order, changes it and saves it in one step, so two changes at
// the same moment never overwrite each other. Return false from `fn` to leave the order as it is.
export function changeOrder(id, fn) {
  return transaction(() => {
    const order = getOrder(id);
    if (!order) return null;
    if (fn(order) === false) return order;
    return saveOrder(order);
  });
}

export function listOrders() {
  return db.prepare('SELECT data FROM orders ORDER BY created_at DESC').all().map(parse);
}

// ---- Backups
// A dated copy of the database in data/backups/.
export function backupDb(label = 'shop') {
  const dir = join(dataDir, 'backups');
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
  let file = join(dir, `${label}-${stamp}.db`);
  for (let n = 2; existsSync(file); n++) file = join(dir, `${label}-${stamp}-${n}.db`); // never hand back an older copy
  // VACUUM INTO writes a complete, consistent copy even while orders are coming in.
  try { db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`); } catch (e) { rmSync(file, { force: true }); throw e; } // e.g. disk full: no half copy
  return file;
}

// Opens a backup and checks it from end to end: SQLite's own check, and every order can be read.
export function verifyBackup(file) {
  const b = new DatabaseSync(file, { readOnly: true });
  try {
    const check = b.prepare('PRAGMA integrity_check').all().map((r) => r.integrity_check).join('; ');
    if (check !== 'ok') throw new Error('The backup is damaged: ' + check.slice(0, 200));
    const rows = b.prepare('SELECT id, data FROM orders').all();
    for (const r of rows) if (JSON.parse(r.data).id !== r.id) throw new Error('Order ' + r.id + ' cannot be read');
    return { orders: rows.length, version: b.prepare('PRAGMA user_version').get().user_version };
  } finally { b.close(); }
}

// Puts a backup back as the shop's database. The shop must be stopped.
// The database it replaces is kept beside it (data/replaced-….db), so this can be undone.
export function restoreBackup(root, file) {
  closeDb();
  const checked = verifyBackup(file);
  const dir = join(root, 'data');
  const live = join(dir, 'shop.db');
  mkdirSync(dir, { recursive: true });
  let kept = null;
  if (existsSync(live)) {
    const d = new DatabaseSync(live);
    try {
      // Only works when nobody else has the database open. It also moves the -wal file's contents into shop.db.
      d.exec('PRAGMA busy_timeout = 1500');
      const mode = d.prepare('PRAGMA journal_mode = DELETE').get().journal_mode;
      if (mode !== 'delete') throw new Error('database is locked');
    } catch (e) {
      if (/locked|busy/i.test(e.message)) throw new Error('The shop is still running. Stop it first, then restore.');
      throw e;
    } finally { d.close(); }
    kept = join(dir, `replaced-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
    renameSync(live, kept);
  }
  try {
    copyFileSync(file, live + '.new');
    renameSync(live + '.new', live);
  } catch (e) {
    rmSync(live + '.new', { force: true });
    if (kept) renameSync(kept, live); // put everything back as it was
    throw e;
  }
  return { ...checked, kept };
}

// Keeps the newest `keep` backups in data/backups/ and deletes older ones. Returns how many were deleted.
export function pruneBackups(keep = 30) {
  const dir = join(dataDir, 'backups');
  if (!existsSync(dir)) return 0;
  const old = readdirSync(dir).filter((f) => /^shop-.*\.db$/.test(f)).sort().reverse().slice(keep);
  for (const f of old) unlinkSync(join(dir, f));
  return old.length;
}

// Orders saved before the database existed (orders/*.json) are moved in once.
function importOldJsonOrders(root) {
  const dir = join(root, 'orders');
  if (!existsSync(dir)) return;
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  if (!files.length) return;
  const done = join(dir, 'imported-to-database');
  mkdirSync(done, { recursive: true });
  for (const f of files) {
    try {
      const o = JSON.parse(readFileSync(join(dir, f), 'utf8'));
      if (o && o.id && !getOrder(o.id)) saveOrder(o);
      renameSync(join(dir, f), join(done, f));
    } catch (e) {
      log.error('old_order_import_failed', { file: f, error: e });
    }
  }
  log.info('old_orders_imported', { files: files.length });
}
