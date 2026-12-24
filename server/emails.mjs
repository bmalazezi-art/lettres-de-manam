// Every email the shop sends about an order. They are sent by the job queue (server/jobs.mjs),
// which writes down each try and tries again when the email provider has a problem.
import { join } from 'node:path';
import { existsSync, statSync } from 'node:fs';
import { getOrder, changeOrder } from './db.mjs';
import { permanent } from './jobs.mjs';
import { sendMail, mailConfigured } from './mailer.mjs';
import { bankDetails, bankInstructions } from './bank.mjs';
import { isLettre } from './lettre.mjs';
import { loadCatalog } from '../build.mjs';

export const siteUrl = (env) => (env.SITE_URL || `http://localhost:${Number(env.PORT) || 4321}`).replace(/\/$/, '');
export const orderUrl = (env, o) => (o.accessKey ? `${siteUrl(env)}/my/${o.accessKey}` : '');
export const guestId = (o) => o.guestKey || o.id; // what guests' links carry; never the order number on new orders
export const money = (n, cur) => `${!cur || cur === 'EUR' ? '€' : cur + ' '}${Number(n).toFixed(2)}`;
export const filesDir = (root, id) => join(root, 'orders', 'files', String(id).replace(/[^\w-]/g, ''));

// Email providers refuse very large emails (Gmail: 25 MB once packed). Above this, we send the link only.
const MAX_ATTACH = 17 * 1024 * 1024;
const names = (o) => [o.name1, o.name2].filter(Boolean).join(' & ');
const hello = (o) => `Dear ${o.fullName || 'friend'},`;
const bye = ['With love,', 'Lettres de Manam'];
const myPage = (env, o) => (orderUrl(env, o) ? ['See your order at any time (this link is private, please keep it to yourself):', orderUrl(env, o), ''] : []);

function attachmentsOf(root, o) {
  const list = (o.files || []).map((f) => ({ filename: f.file, path: join(filesDir(root, o.id), f.file) }));
  if (!list.length || list.some((a) => !existsSync(a.path))) throw permanent('The files are not there. Make the files again.');
  return { list, fits: list.reduce((n, a) => n + statSync(a.path).size, 0) <= MAX_ATTACH };
}

function shopOnly(env) {
  if (!env.SHOP_EMAIL) throw permanent('SHOP_EMAIL is not set in .env');
  return env.SHOP_EMAIL;
}

const EMAILS = {
  // The order itself: files to a digital customer, print files to you, links to a letter's couple.
  delivery({ root, env, o }) {
    if (o.paymentStatus !== 'paid') throw permanent('This order is not paid.');
    if (isLettre(o)) return letterReady(env, o);
    const wish = (loadCatalog().SHOP.thankYouCard || {}).message;
    const { list, fits } = attachmentsOf(root, o);
    if (o.format === 'digital') {
      if (!fits && !orderUrl(env, o)) throw permanent('The files are too large to email, and this order has no private page.');
      return {
        to: o.email, bcc: env.SHOP_EMAIL || undefined,
        subject: `Your Lettres de Manam files · ${names(o) || o.suite} · ${o.id}`,
        text: [hello(o), '',
          `Thank you for your order. ${fits ? 'Here are' : 'We have made'} your ${o.suite} files (${o.colourway}).`, '',
          'For each piece you have:',
          ' • a print-ready PDF, to print at home or at any print shop, and',
          ' • a phone version (PNG) to send on WhatsApp, by email or to share on Instagram.', '',
          ...(orderUrl(env, o) ? [fits ? 'You can also download them from your private page (please keep this link to yourself):' : 'Together they are too large for an email. Download them from your private page (please keep this link to yourself):', orderUrl(env, o), ''] : []),
          'Printing tips: ask for heavy cotton or textured card (300–600 gsm) and choose "actual size" when printing.',
          'For the round locations card, cut along the edge, or ask the print shop to cut it round.', '',
          `Your order number is ${o.id}. If anything needs changing, reply to this email.`, '',
          ...(wish ? [`And from all of us: ${wish}`, ''] : []), ...bye].join('\n'),
        attachments: fits ? list : undefined
      };
    }
    return {
      to: shopOnly(env),
      subject: `New paid order to print · ${o.id} · ${o.suite}`,
      text: [`Order ${o.id} is paid. The print-ready files are ${fits ? 'attached and ' : ''}saved in orders/files/${o.id}/.`,
        ...(fits ? [] : ['Together they are too large for an email.']), `Open the order: ${siteUrl(env)}/admin/order/${o.id}`, '',
        `Suite: ${o.suite} · ${o.colourway}`, `Pieces: ${(o.pieces || []).join(', ')}`, `Quantity: ${o.quantity}`,
        ...(o.printCounts ? o.printCounts : o.guests ? [`Welcome cards: ${o.guests} (one per guest)`] : []),
        `Needed by: ${o.needBy || 'not given'}`, '',
        `Ship to: ${o.fullName}`, `${o.address || ''}`, `${o.country || ''}`, `Email: ${o.email} · Phone: ${o.phone || '—'}`, '',
        `Notes: ${o.notes || '—'}`, '',
        'The Merci thank-you card (front and back, 6 x 4 in) with their names is there too. Put one in the box.'].join('\n'),
      attachments: fits ? list : undefined
    };
  },

  // The couple's own Wish Library links: the one their guests use, and their private library.
  wishes({ env, o }) {
    if (!o.wishKey) throw permanent('This order has no Wish Library.');
    return {
      to: o.email, bcc: env.SHOP_EMAIL || undefined, subject: `Your Wish Library is open · ${o.id}`,
      text: [hello(o), '', 'Your Wish Library is open. Guests who scan the QR code on your sign can leave a wish here:', o.wishUrl, '',
        'You can send that link to anyone who cannot be there, too.', '', 'Read every wish in your private library (keep this link to yourselves):', `${o.wishUrl}&k=${o.wishKey}`, '',
        `The library stays open until ${o.wishUntil}, twelve months after your wedding. Print or save the wishes you love before then.`, '', ...bye].join('\n')
    };
  },

  // While customers pay later (PAYMENTS=off): the order is confirmed, you arrange the payment.
  'order-received': ({ env, o }) => ({
    to: o.email,
    subject: `We received your order ${o.id} · Lettres de Manam`,
    text: [hello(o), '',
      `Thank you for your order${names(o) ? ` for ${names(o)}` : ''}. We have received it with exactly the wording you approved.`, '',
      `Order number: ${o.id}`, `Suite: ${o.suite || '—'}${o.colourway ? ' · ' + o.colourway : ''}`,
      `Total: ${money(o.amountToPay, o.currency)}${o.shippingCost ? ` (including ${money(o.shippingCost, o.currency)} shipping)` : ''}`, '',
      'We will write to you within 24 hours about payment. We start preparing your order as soon as it is paid.', '',
      ...myPage(env, o), 'If anything needs changing, simply reply to this email.', '', ...bye].join('\n')
  }),

  // How to pay by bank transfer.
  'bank-details'({ root, env, o }) {
    const bank = bankDetails(root);
    if (!bank) throw permanent('The bank details in src/shop-config.js are empty.');
    return bankInstructions(env, o, bank, myPage(env, o));
  },

  'payment-received': ({ env, o }) => ({
    to: o.email,
    subject: `Your payment has arrived · ${o.id}`,
    text: [hello(o), '', `Thank you: your payment of ${money(o.amountToPay, o.currency)} for order ${o.id} has arrived.`,
      'We now prepare exactly what you approved, and write again when it is on its way.', '', ...myPage(env, o), ...bye].join('\n')
  }),

  'shop-new-order'({ env, o }) {
    return {
      to: shopOnly(env), replyTo: o.email,
      subject: `New order to be paid · ${o.id} · ${money(o.amountToPay, o.currency)} · ${o.fullName || ''}`,
      text: [`New order ${o.id}. The customer has NOT paid yet: arrange the payment with them (reply to this email to write to them).`, '',
        `Customer: ${o.fullName || '—'} · ${o.email || '—'} · ${o.phone || 'no phone'}`, `Country: ${o.country || '—'}`,
        `Suite: ${o.suite || '—'}${o.colourway ? ' · ' + o.colourway : ''} · ${o.format === 'digital' ? 'digital' : 'printed'}`,
        `Pieces: ${(o.pieces || []).join(', ') || '—'}`, `Quantity: ${o.quantity || '—'}`, `Total: ${money(o.amountToPay, o.currency)}`, '',
        `Everything they wrote: ${siteUrl(env)}/admin/order/${o.id}`, '',
        'When the money is in your account: open the order in /admin and fill in "Confirm the payment". The files are then made by themselves.'].join('\n')
    };
  },

  'status-printing': ({ o }) => update(o, 'Good news: your invitations are now being printed and finished by hand.'),
  'status-shipped': ({ o }) => update(o, `Good news: your invitations are on their way.${o.tracking ? ' Tracking number: ' + o.tracking : ''} Delivery usually takes 3 to 7 working days.`),
  'status-cancelled': ({ o }) => update(o, 'Your order has been cancelled. If you did not expect this, please reply to this email.')
};
const update = (o, line) => ({ to: o.email, subject: `Your Lettres de Manam order ${o.id}`, text: [hello(o), '', line, '', `Order number: ${o.id}`, '', ...bye].join('\n') });

function letterReady(env, o) {
  const link = o.lettreLink, wish = (loadCatalog().SHOP.thankYouCard || {}).message;
  if (!link || !o.lettreKey) throw permanent('The letter is not active yet.');
  return {
    to: o.email, bcc: env.SHOP_EMAIL || undefined,
    subject: `Your digital letter is ready · ${names(o)} · ${o.id}`,
    text: [hello(o), '', 'Your digital letter is ready to send. This is the link for your guests:', link, '',
      'To greet a guest by name on the envelope, add their name to the end of the link, for example:', `${link}&to=Marie%20%26%20Luc`, '',
      'Your guests reply on the invitation itself. See every reply here (this page is only for you two, please keep it private):',
      `${siteUrl(env)}/lettre-replies.html?id=${guestId(o)}&k=${o.lettreKey}`, '',
      'Your letter also has a Wish Library: guests can leave you a wish from the letter. Read them here (private too):', `${o.wishUrl}&k=${o.wishKey}`, '',
      `Your order number is ${o.id}. If any wording needs changing, simply reply to this email and we will update your letter.`, '',
      ...(wish ? [`And from all of us: ${wish}`, ''] : []), ...bye].join('\n')
  };
}

export const EMAIL_LABELS = {
  delivery: 'The order itself', wishes: 'Wish Library links', 'order-received': 'Order confirmation', 'bank-details': 'How to pay (bank details)',
  'payment-received': 'Payment has arrived', 'shop-new-order': 'New order, to you', 'status-printing': 'Now printing', 'status-shipped': 'On its way', 'status-cancelled': 'Cancelled'
};
// What a customer must have; the admin list says so when one of these fails.
export const isEmail = (v) => typeof v === 'string' && v.length <= 160 && /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]{2,}$/.test(v);

// The job queue calls this for each email.
export const emailHandler = ({ root, env, send = sendMail }) => async (job) => {
  const o = getOrder(job.order_id);
  if (!o) throw permanent('Order not found.');
  if (o.cleanedAt) throw permanent('The wording of this order was deleted under the privacy policy.');
  if (!EMAILS[job.name]) throw permanent('Unknown email: ' + job.name);
  if (!mailConfigured(env)) throw permanent('Email is not set up in .env (SMTP_HOST, SMTP_USER, SMTP_PASS).');
  const message = EMAILS[job.name]({ root, env, o });
  if (!isEmail(message.to)) throw permanent('There is no valid email address to send to.');
  // The same id on every try: most mail programs then show a repeated email only once.
  const domain = (String(env.MAIL_FROM || env.SMTP_USER).match(/@([\w.-]+)/) || [, 'localhost'])[1];
  const r = await send(env, { ...message, messageId: `<order-${job.id}-${job.name}@${domain}>` });
  if (!r || !r.sent) throw new Error((r && r.reason) || 'The email was not sent.');
  return {
    detail: 'accepted by the email provider',
    commit() {
      if (job.name !== 'delivery' || o.format !== 'digital') return;
      changeOrder(o.id, (now) => {
        if (now.cleanedAt) return false;
        if (!now.deliveredAt) now.deliveredAt = new Date().toISOString();
        if (/^(paid|files ready|letter ready)/.test(now.status || '')) now.status = 'delivered';
      });
    }
  };
};
