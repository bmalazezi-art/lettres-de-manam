// Deletes customers' personal wording on time, as promised in the privacy policy (src/privacy.html):
//   · printed and digital orders: wording, photo, guest list, envelope addresses and print files,
//     within three months of delivery (unless "keep for a reprint" is ticked in the admin page)
//   · Digital Letters: the letter, guests' replies and photos, twelve months after the wedding
//   · the Wish Library (online wishes): twelve months after the wedding, even when the rest of the order went earlier
// What stays is the sales record the tax office may ask for: who bought what, when, and for how much.
// Deleting is for good. Backups in data/backups/ are cleaned the same way.
//
// The server runs this by itself (dev.mjs).  npm run cleanup shows what is due; npm run cleanup -- --now does it.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { openDb, listOrders, getOrder, saveOrder } from './db.mjs';
import * as log from './log.mjs';

const DAY = 86400e3;
export const DAYS_AFTER_DELIVERY = 85; // a few days inside the promised three months
export const MONTHS_AFTER_WEDDING = 12;

// The sales record. Everything not on this list is deleted, so a new wording field can never be forgotten.
const KEEP = ['id', 'status', 'submittedAt', 'paidAt', 'shippedAt', 'receivedAt', 'deliveredAt', 'format', 'suiteId', 'suite', 'colourId', 'colourway',
  'pieceIds', 'pieces', 'quantity', 'guests', 'printCounts', 'amountToPay', 'shippingCost', 'currency', 'estimatedTotal',
  'fullName', 'email', 'phone', 'address', 'country', 'tracking', 'paysera',
  // how it was paid, and what was made and sent; the code, because it works once per customer
  'paymentStatus', 'pdfStatus', 'emailStatus', 'paidBy', 'paymentRef', 'paymentTest', 'refundedAmount', 'refundedAt', 'filesAt', 'attention', 'payLater', 'promoCode',
  'accessKey', 'requestKey', 'requestHash',
  // the Wish Library keeps working until it closes: its key, the couple's names and the closing date
  'wishKey', 'wishNames', 'wishUntil', 'wishUrl', 'wishClosedAt', 'guestKey'];
const WISH_FIELDS = ['wishKey', 'wishNames', 'wishUntil', 'wishUrl', 'guestKey'];
const wishOpen = (o, now) => Boolean(o.wishKey && o.wishUntil && now <= Date.parse(o.wishUntil + 'T23:59:59Z'));
const hasTable = (db, name) => Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name));

const hasColumn = (db, table, name) => db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === name);

const time = (v) => { const t = Date.parse(v || ''); return Number.isFinite(t) ? t : null; };
const isLetter = (o) => o.suiteId === 'lettre';

// When this order's personal wording must go (a time in ms), or null if its clock has not started.
export function dueAt(o) {
  if (o.cleanedAt) return null;
  const status = o.status || '';
  if (isLetter(o)) {
    if (!/^(delivered|completed)/.test(status)) return null;
    const wedding = /^\d{4}-\d{2}-\d{2}$/.test(o.weddingDate || '') ? time(o.weddingDate + 'T00:00:00Z') : null;
    if (wedding === null) return null; // listed in the admin page as "no wedding date"
    const d = new Date(wedding);
    d.setUTCMonth(d.getUTCMonth() + MONTHS_AFTER_WEDDING);
    // a mistyped date in the past must not delete a letter that was only just sent
    return Math.max(d.getTime(), (time(o.deliveredAt) || 0) + DAYS_AFTER_DELIVERY * DAY);
  }
  if (o.keepForReprint) return null;
  let from = null;
  // For printed orders `deliveredAt` only means "print files made", so the clock starts when the parcel is posted.
  if (o.format === 'digital') { if (/^(delivered|completed)/.test(status)) from = time(o.deliveredAt) || time(o.receivedAt); }
  else if (/^(shipped|delivered|completed)/.test(status)) from = time(o.shippedAt) || time(o.receivedAt);
  return from === null ? null : from + DAYS_AFTER_DELIVERY * DAY;
}

// What is due now, and what comes up in the next `days` days.
export function cleanupPlan(root, { now = Date.now(), days = 14 } = {}) {
  openDb(root);
  const all = listOrders().map((o) => ({ order: o, due: dueAt(o) })).filter((x) => x.due !== null).sort((a, b) => a.due - b.due);
  return { due: all.filter((x) => x.due <= now), soon: all.filter((x) => x.due > now && x.due <= now + days * DAY) };
}

const hasReplies = (db) => hasTable(db, 'rsvps');

// Deletes one order's personal wording, photos, files and replies, and keeps its sales record.
export function cleanOrder(root, id, now = Date.now()) {
  const db = openDb(root);
  const o = getOrder(id);
  if (!o || o.cleanedAt) return false;
  if (!/^[\w-]{4,60}$/.test(o.id)) throw new Error('Unexpected order number');
  const orders = join(root, 'orders');
  // Files first: if one can't be deleted, the order stays marked as not cleaned and is tried again next time.
  rmSync(join(orders, 'files', o.id), { recursive: true, force: true });
  rmSync(join(orders, 'lettre', o.id), { recursive: true, force: true });
  if (o.photoFile) rmSync(join(orders, basename(dirname(o.photoFile)), basename(o.photoFile)), { force: true });
  const old = join(orders, 'imported-to-database');
  if (existsSync(old)) for (const f of readdirSync(old).filter((x) => x.endsWith('.json'))) {
    let same = false;
    try { same = JSON.parse(readFileSync(join(old, f), 'utf8')).id === o.id; } catch { /* not an order file */ }
    if (same) rmSync(join(old, f), { force: true });
  }
  const kept = Object.fromEntries(KEEP.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
  kept.cleanedAt = new Date(now).toISOString();
  const closeWishes = !wishOpen(o, now);
  if (closeWishes) { WISH_FIELDS.forEach((k) => delete kept[k]); if (o.wishKey) kept.wishClosedAt = kept.cleanedAt; }
  db.exec('PRAGMA secure_delete = ON'); // overwrite the old text, don't just hide it
  db.exec('BEGIN IMMEDIATE');
  try {
    if (hasReplies(db)) db.prepare('DELETE FROM rsvps WHERE order_id = ?').run(o.id);
    if (closeWishes && hasTable(db, 'wishes')) db.prepare('DELETE FROM wishes WHERE order_id = ?').run(o.id);
    db.prepare("UPDATE jobs SET status = 'cancelled' WHERE order_id = ? AND status IN ('queued','failed')").run(o.id);
    saveOrder(kept);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  return true;
}

// A Wish Library whose time is up: its wishes are deleted and its links stop working.
export function closeWishLibraries(root, now = Date.now()) {
  const db = openDb(root), closed = [];
  for (const o of listOrders()) {
    if (!o.wishKey || wishOpen(o, now)) continue;
    db.exec('PRAGMA secure_delete = ON');
    db.exec('BEGIN IMMEDIATE');
    try {
      if (hasTable(db, 'wishes')) db.prepare('DELETE FROM wishes WHERE order_id = ?').run(o.id);
      WISH_FIELDS.forEach((k) => delete o[k]);
      o.wishClosedAt = new Date(now).toISOString();
      saveOrder(o);
      db.exec('COMMIT');
      closed.push(o.id);
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  if (closed.length) db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  return closed;
}

// Older backups still hold the full wording: give them the same cleaned rows.
export function cleanBackups(root) {
  openDb(root);
  const dir = join(root, 'data', 'backups');
  const cleaned = listOrders().filter((o) => o.cleanedAt || o.wishClosedAt);
  const problems = [];
  let changed = 0;
  if (!cleaned.length || !existsSync(dir)) return { changed, problems };
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.db'))) {
    let b;
    try {
      b = new DatabaseSync(join(dir, f));
      b.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = DELETE; PRAGMA secure_delete = ON;');
      const get = b.prepare('SELECT data FROM orders WHERE id = ?');
      const hasWishes = hasTable(b, 'wishes'), countWishes = hasWishes ? b.prepare('SELECT COUNT(*) AS n FROM wishes WHERE order_id = ?') : null;
      const todo = cleaned.filter((o) => { const r = get.get(o.id); if (!r) return false; const old = JSON.parse(r.data); return (o.cleanedAt && !old.cleanedAt) || (o.wishClosedAt && !old.wishClosedAt) || (o.wishClosedAt && hasWishes && countWishes.get(o.id).n > 0); });
      if (!todo.length) continue;
      const replies = hasReplies(b);
      b.exec('BEGIN IMMEDIATE');
      for (const o of todo) {
        b.prepare('UPDATE orders SET status = ?, data = ? WHERE id = ?').run(o.status, JSON.stringify(o), o.id);
        if (hasColumn(b, 'orders', 'guest_key')) b.prepare('UPDATE orders SET guest_key = ? WHERE id = ?').run(o.guestKey || null, o.id);
        if (replies && o.cleanedAt) b.prepare('DELETE FROM rsvps WHERE order_id = ?').run(o.id);
        if (hasWishes && !o.wishKey) b.prepare('DELETE FROM wishes WHERE order_id = ?').run(o.id);
      }
      b.exec('COMMIT');
      b.exec('VACUUM');
      changed++;
    } catch (e) { problems.push(`backup ${f}: ${e.message}`); } finally { try { b && b.close(); } catch { /* already closed */ } }
  }
  return { changed, problems };
}

// Cleans everything that is due. Returns the order numbers, and anything that went wrong.
export function runCleanup(root, { now = Date.now() } = {}) {
  const done = [], problems = [];
  for (const { order } of cleanupPlan(root, { now }).due) {
    try { if (cleanOrder(root, order.id, now)) done.push(order.id); } catch (e) { problems.push(`${order.id}: ${e.message}`); }
  }
  let wishesClosed = [];
  try { wishesClosed = closeWishLibraries(root, now); } catch (e) { problems.push('Wish Library: ' + e.message); }
  const b = cleanBackups(root);
  return { done, wishesClosed, backups: b.changed, problems: [...problems, ...b.problems] };
}

// Runs shortly after the server starts, then every six hours.
export function scheduleCleanup(root) {
  const go = () => {
    try {
      const r = runCleanup(root);
      if (r.done.length) log.info('privacy_cleanup_done', { orders: r.done.join(', ') });
      if (r.wishesClosed.length) log.info('privacy_wishes_closed', { orders: r.wishesClosed.join(', ') });
      r.problems.forEach((p) => log.error('privacy_cleanup_problem', { error: p }));
    } catch (e) { log.error('privacy_cleanup_failed', { error: e }); }
  };
  setTimeout(go, 10e3).unref();
  setInterval(go, 6 * 3600e3).unref();
}
