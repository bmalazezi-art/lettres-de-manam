// The shop's database: one SQLite file, data/shop.db. No separate database server needed.
// Each order is one row. The main facts have their own columns (for sorting, searching and totals),
// and the full order, with the customer's wording, is kept as JSON in `data`.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync, readdirSync, readFileSync, renameSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

let db = null;
let dataDir = null;

export function openDb(root) {
  if (db) return db;
  dataDir = join(root, 'data');
  mkdirSync(dataDir, { recursive: true });
  db = new DatabaseSync(join(dataDir, 'shop.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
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
  importOldJsonOrders(root);
  return db;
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
  data: JSON.stringify(o)
});

// Saves a whole order (new or changed).
export function saveOrder(order) {
  const c = columns(order);
  const keys = Object.keys(c);
  db.prepare(`INSERT INTO orders (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})
    ON CONFLICT(id) DO UPDATE SET ${keys.filter((k) => k !== 'id').map((k) => `${k}=excluded.${k}`).join(',')}`)
    .run(...keys.map((k) => c[k]));
  return order;
}

export function getOrder(id) {
  const row = db.prepare('SELECT data FROM orders WHERE id = ?').get(String(id));
  return row ? JSON.parse(row.data) : null;
}

// Changes some fields of an order and saves it.
export function updateOrder(id, changes) {
  const order = getOrder(id);
  if (!order) return null;
  return saveOrder(Object.assign(order, changes));
}

export function listOrders() {
  return db.prepare('SELECT data FROM orders ORDER BY created_at DESC').all().map((r) => JSON.parse(r.data));
}

// A dated copy of the database in data/backups/.
export function backupDb() {
  const dir = join(dataDir, 'backups');
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
  let file = join(dir, `shop-${stamp}.db`);
  for (let n = 2; existsSync(file); n++) file = join(dir, `shop-${stamp}-${n}.db`); // never hand back an older copy
  // VACUUM INTO writes a complete, consistent copy even while orders are coming in.
  db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  return file;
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
      console.error('Could not import', f, e.message);
    }
  }
  console.log(`Moved ${files.length} older order file(s) into the database.`);
}
