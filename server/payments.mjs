// The only place where an order becomes paid, failed or refunded.
// Everything happens in one database transaction: the payment is recorded, the order is marked,
// and the job that makes the files is created together. Asking twice changes nothing the second time.
import { transaction, getOrder, saveOrder } from './db.mjs';
import { enqueue } from './jobs.mjs';
import * as log from './log.mjs';

export const centsOf = (order) => Math.round(Number(order.amountToPay || 0) * 100);
const clean = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n) || null;

export function addAttention(order, text) {
  if (!String(order.attention || '').includes(text)) order.attention = [order.attention, text].filter(Boolean).join(' · ').slice(0, 600);
}

function addEvent(db, order, event, p) {
  // The same news about the same payment is written down once, however often it is repeated.
  const same = db.prepare('SELECT id FROM payments WHERE order_id = ? AND event = ? AND provider = ? AND reference IS ? AND detail IS ?')
    .get(order.id, event, p.provider, p.reference ?? null, p.detail ?? null);
  if (same) return false;
  db.prepare('INSERT INTO payments (order_id, at, event, provider, reference, amount_cents, currency, test, recorded_by, detail) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(order.id, new Date().toISOString(), event, p.provider, p.reference ?? null, p.amountCents ?? null, p.currency ?? null, p.test ? 1 : 0, p.by, p.detail ?? null);
  return true;
}

export const paymentEvents = (orderId) => transaction((db) => db.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY id').all(orderId));

/**
 * The money for an order is confirmed: by Paysera's signed message, or by you in /admin.
 * p: { provider, reference, amountCents, currency, test, by, detail }
 * Returns 'paid' (just now), 'already' (nothing changed), 'extra' (a second, different payment) or 'missing'.
 */
export function confirmPayment(orderId, p) {
  p = { ...p, reference: clean(p.reference, 80), detail: clean(p.detail, 300) };
  const result = transaction((db) => {
    const order = getOrder(orderId);
    if (!order) return 'missing';
    if (p.reference) {
      const used = db.prepare("SELECT order_id FROM payments WHERE event = 'paid' AND provider = ? AND reference = ?").get(p.provider, p.reference);
      if (used && used.order_id === order.id) return 'already';
      if (used) throw Object.assign(new Error(`This payment (${p.reference}) was already used for order ${used.order_id}.`), { userError: true });
    }
    if (order.paymentStatus === 'paid' || order.paymentStatus === 'refunded') {
      if (!p.reference) return 'already';
      // A different payment for an order that is already paid: the customer may have paid twice.
      if (!addEvent(db, order, 'extra', p)) return 'already';
      addAttention(order, `A second payment arrived (${p.provider} ${p.reference}). Check it, and refund it if the customer paid twice.`);
      saveOrder(order);
      return 'extra';
    }
    addEvent(db, order, 'paid', p);
    order.paymentStatus = 'paid';
    order.paidAt = new Date().toISOString();
    order.paidBy = p.provider;
    order.paymentRef = p.reference || undefined;
    if (p.test) order.paymentTest = true;
    delete order.attention;
    if (order.status === 'cancelled' || order.cleanedAt) {
      // Paid after it was cancelled: keep the money recorded, but let a person decide what happens.
      addAttention(order, 'A payment arrived for a cancelled order. Refund it, or set the order back to "paid" and make the files.');
      saveOrder(order);
      return 'paid';
    }
    order.status = 'paid';
    saveOrder(order);
    enqueue(order.id, 'files', 'files', { by: 'payment', payload: { email: true } });
    // Digital orders arrive within minutes; for printed ones the terms promise a word that the payment came.
    if (order.format !== 'digital') enqueue(order.id, 'email', 'payment-received', { by: 'payment' });
    return 'paid';
  });
  if (result === 'paid') log.info('payment_confirmed', { order: orderId, provider: p.provider, by: p.by, test: Boolean(p.test) });
  if (result === 'extra') log.warn('payment_extra', { order: orderId, provider: p.provider });
  return result;
}

/**
 * News about a payment that is not (or not yet) money we can count on. Never touches a paid order's status.
 * event: 'pending', 'failed' or 'refused' (it arrived, but does not match the order).
 */
export function notePayment(orderId, event, p, attention) {
  const changed = transaction((db) => {
    const order = getOrder(orderId);
    if (!order) return false;
    const added = addEvent(db, order, event, { ...p, reference: clean(p.reference, 80), detail: clean(p.detail, 300) });
    if (!added) return false;
    if (order.paymentStatus === 'pending' || order.paymentStatus === 'failed') order.paymentStatus = event === 'pending' ? 'pending' : 'failed';
    if (attention) addAttention(order, attention);
    saveOrder(order);
    return true;
  });
  if (changed) log[event === 'pending' ? 'info' : 'warn']('payment_' + event, { order: orderId, provider: p.provider, detail: p.detail });
  return changed;
}

/**
 * Writes down a refund you already made in Paysera or at the bank. It moves no money itself.
 * The full amount: the order becomes refunded. Less: it stays paid, with the refunded part noted.
 */
export function recordRefund(orderId, p) {
  const result = transaction((db) => {
    const order = getOrder(orderId);
    if (!order) throw Object.assign(new Error('Order not found.'), { userError: true });
    if (order.paymentStatus !== 'paid') throw Object.assign(new Error('Only a paid order can be refunded.'), { userError: true });
    const before = Math.round((order.refundedAmount || 0) * 100), total = before + p.amountCents;
    if (!(p.amountCents > 0) || total > centsOf(order)) throw Object.assign(new Error('The refund must be more than 0 and not more than what was paid.'), { userError: true });
    const full = total === centsOf(order);
    db.prepare('INSERT INTO payments (order_id, at, event, provider, reference, amount_cents, currency, test, recorded_by, detail) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .run(order.id, new Date().toISOString(), full ? 'refunded' : 'partly_refunded', p.provider || 'other', clean(p.reference, 80), p.amountCents, order.currency, order.paymentTest ? 1 : 0, p.by, clean(p.detail, 300));
    order.refundedAmount = total / 100;
    order.refundedAt = new Date().toISOString();
    if (full) {
      order.paymentStatus = 'refunded';
      delete order.attention;
      if (!/^(shipped|delivered|completed)/.test(order.status || '')) order.status = 'cancelled';
      // Nothing more is made or sent for it.
      db.prepare("UPDATE jobs SET status = 'cancelled', finished_at = ? WHERE order_id = ? AND status = 'queued'").run(new Date().toISOString(), order.id);
    }
    saveOrder(order);
    return full ? 'refunded' : 'partly_refunded';
  });
  log.info('payment_' + result, { order: orderId });
  return result;
}

// Turns a checked Paysera confirmation into one of the above. Returns a word for the log.
export function applyPayseraCallback(env, info) {
  const order = getOrder(info.orderId.replace(/[^\w-]/g, ''));
  if (!order) { log.warn('payment_unknown_order', { provider: 'paysera' }); return 'missing'; }
  const base = { provider: 'paysera', reference: info.requestId, amountCents: info.paidCents ?? info.askedCents, currency: info.paidCurrency || info.askedCurrency, test: info.test, by: 'paysera' };
  if (info.status === '1') {
    // Status 1 is the only one that means the money was paid.
    if (info.test && env.PAYSERA_TEST === '0') {
      notePayment(order.id, 'refused', { ...base, detail: 'test payment on the live shop' }, 'A TEST payment came in on the live shop: no money was received.');
      return 'refused';
    }
    const due = centsOf(order);
    const askedOk = info.askedCents === due && info.askedCurrency === order.currency;
    const paidOk = info.paidCents === null || ((info.paidCurrency || info.askedCurrency) === order.currency && info.paidCents >= due);
    if (!askedOk || !paidOk) {
      if (order.paymentStatus !== 'paid') notePayment(order.id, 'refused', { ...base, detail: 'amount or currency does not match the order' },
        'Paysera reports a payment that does not match this order\u2019s total. Check it in Paysera; if it is right, confirm it here by hand.');
      return 'refused';
    }
    return confirmPayment(order.id, base);
  }
  if (info.status === '0') { notePayment(order.id, 'failed', { ...base, detail: 'Paysera: the payment was not made' }); return 'failed'; }
  if (info.status === '2') { notePayment(order.id, 'pending', { ...base, detail: 'Paysera: accepted, the money is not there yet' }); return 'pending'; }
  if (info.status === '4') { notePayment(order.id, 'pending', { ...base, detail: 'Paysera: made, but Paysera will not confirm the money' }, 'Paysera will not confirm this payment itself. Check your account, then confirm it here by hand.'); return 'pending'; }
  if (info.status === '5') { notePayment(order.id, 'pending', { ...base, detail: 'Paysera: refunded' }, 'Paysera reports a refund. Write it down under "Refund".'); return 'refund-reported'; }
  log.info('payment_other_status', { order: order.id, status: info.status }); // 3: extra details about the payer
  return 'ignored';
}
