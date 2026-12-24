// Payment by bank transfer: the details customers pay to, and the email with them.
// The details live in src/shop-config.js (bankTransfer). Nothing is shown until the IBAN is filled in.
import { join } from 'node:path';
import { loadShop } from './pricing.mjs';
import { sendMail, mailConfigured } from './mailer.mjs';

export function bankDetails(root) {
  const b = (loadShop(join(root, 'src')).shop || {}).bankTransfer || {};
  if (!b.active || !String(b.iban || '').trim() || !String(b.accountHolder || '').trim()) return null;
  return { accountHolder: b.accountHolder.trim(), iban: b.iban.trim(), bic: String(b.bic || '').trim(), bankName: String(b.bankName || '').trim(), payWithinDays: b.payWithinDays || 7 };
}

const money = (n, cur) => `${cur === 'EUR' ? '€' : cur + ' '}${Number(n).toFixed(2)}`;

export async function sendBankInstructions(env, order, bank) {
  if (!mailConfigured(env)) return { sent: false };
  const digital = order.format === 'digital';
  const lines = [
    `Dear ${order.fullName || 'friend'},`,
    '',
    `Thank you for your order ${order.id} (${order.suite}${order.colourway ? ', ' + order.colourway : ''}).`,
    '',
    'To confirm it, please pay by bank transfer:',
    '',
    `  Amount:          ${money(order.amountToPay, order.currency)}`,
    `  Account holder:  ${bank.accountHolder}`,
    `  IBAN:            ${bank.iban}`,
    ...(bank.bic ? [`  BIC / SWIFT:     ${bank.bic}`] : []),
    ...(bank.bankName ? [`  Bank:            ${bank.bankName}`] : []),
    `  Reference:       ${order.id}`,
    '',
    'Please write the order number as the reference, so we can match your payment.',
    `Kindly pay within ${bank.payWithinDays} days. Transfers usually arrive in 1 to 3 working days.`,
    '',
    digital
      ? 'As soon as your payment arrives, we send your ' + (/lettre|letter/i.test(order.suite || '') ? 'letter link' : 'files') + ' by email.'
      : 'As soon as your payment arrives, we print and finish your invitations exactly as you approved them, and send you the tracking number.',
    '',
    'If you have any question, simply reply to this email.',
    '',
    'With love,',
    'Lettres de Manam'
  ];
  return sendMail(env, { to: order.email, bcc: env.SHOP_EMAIL || undefined, subject: `Your order ${order.id} · how to pay`, text: lines.join('\n') });
}
