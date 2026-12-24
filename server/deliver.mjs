// After payment: makes the files for an order and emails them.
// Digital orders: the customer receives their PDFs and phone images.
// Printed orders: you receive the print-ready PDFs, ready to send to your printer.
import { openDb, getOrder, saveOrder } from './db.mjs';
import { join, basename } from 'node:path';
import { renderOrder, renderThankYou } from './render.mjs';
import { loadCatalog } from '../build.mjs';
import { sendMail, mailConfigured } from './mailer.mjs';
import { isLettre, newLettreKey } from './lettre.mjs';
import { openWishLibrary } from './wishes.mjs';

export async function deliverOrder(root, env, orderId) {
  openDb(root);
  const order = getOrder(String(orderId).replace(/[^\w-]/g, ''));
  if (!order) throw new Error('Order not found: ' + orderId);
  if (order.cleanedAt) throw new Error('the wording of this order was deleted under the privacy policy');
  const save = () => saveOrder(order);
  const outDir = join(root, 'orders', 'files', order.id);
  const digital = order.format === 'digital';

  if (isLettre(order)) return deliverLettre(env, order, save);
  // The Wish Library: its private key, and the link the QR code on the sign points to.
  const wishLinks = openWishLibrary(order, env.SITE_URL);
  if (wishLinks) save();
  const files = await renderOrder(root, order, outDir, digital ? ['pdf', 'png'] : ['pdf']);
  // Every printed box gets a "Merci" card with the couple's names.
  if (!digital) files.push(...(await renderThankYou(root, order, outDir)));
  const wish = (loadCatalog().SHOP.thankYouCard || {}).message;
  order.files = files.map((f) => ({ piece: f.piece, kind: f.kind, file: basename(f.path) }));
  const attachments = files.map((f) => ({ filename: basename(f.path), path: f.path }));
  const names = [order.name1, order.name2].filter(Boolean).join(' & ');

  if (digital) {
    const result = await sendMail(env, {
      to: order.email,
      bcc: env.SHOP_EMAIL || undefined,
      subject: `Your Lettres de Manam files · ${names || order.suite} · ${order.id}`,
      text: [
        `Dear ${order.fullName || 'friend'},`,
        '',
        `Thank you for your order. Here are your ${order.suite} files (${order.colourway}).`,
        '',
        'For each piece you have:',
        ' • a print-ready PDF, to print at home or at any print shop, and',
        ' • a phone version (PNG) to send on WhatsApp, by email or to share on Instagram.',
        '',
        'Printing tips: ask for heavy cotton or textured card (300–600 gsm) and choose "actual size" when printing.',
        'For the round locations card, cut along the edge, or ask the print shop to cut it round.',
        '',
        `Your order number is ${order.id}. If anything needs changing, reply to this email.`,
        '',
        ...(wish ? [`And from all of us: ${wish}`, ''] : []),
        'With love,',
        'Lettres de Manam'
      ].join('\n'),
      attachments
    });
    order.status = result.sent ? 'delivered' : 'files ready, email not sent (' + result.reason + ')';
  } else {
    const result = env.SHOP_EMAIL ? await sendMail(env, {
      to: env.SHOP_EMAIL,
      subject: `New paid order to print · ${order.id} · ${order.suite}`,
      text: [
        `Order ${order.id} is paid. Print-ready files are attached and saved in orders/files/${order.id}/.`,
        '',
        `Suite: ${order.suite} · ${order.colourway}`,
        `Pieces: ${(order.pieces || []).join(', ')}`,
        `Quantity: ${order.quantity}`,
        ...(order.printCounts ? order.printCounts : order.guests ? [`Welcome cards: ${order.guests} (one per guest)`] : []),
        `Needed by: ${order.needBy || 'not given'}`,
        '',
        `Ship to: ${order.fullName}`,
        `${order.address || ''}`,
        `${order.country || ''}`,
        `Email: ${order.email} · Phone: ${order.phone || '—'}`,
        '',
        `Notes: ${order.notes || '—'}`,
        '',
        'The Merci thank-you card (front and back, 6 x 4 in) with their names is attached too. Put one in the box.'
      ].join('\n'),
      attachments
    }) : { sent: false, reason: 'SHOP_EMAIL not set' };
    order.status = 'ready to print' + (result.sent ? '' : ' (files saved, email not sent: ' + result.reason + ')');
  }
  order.deliveredAt = new Date().toISOString();
  save();
  if (wishLinks && order.email) {
    // The couple's own links: the one their guests use, and their private library.
    await sendMail(env, {
      to: order.email, bcc: env.SHOP_EMAIL || undefined, subject: `Your Wish Library is open · ${order.id}`,
      text: [`Dear ${order.fullName || 'friend'},`, '', 'Your Wish Library is open. Guests who scan the QR code on your sign can leave a wish here:', wishLinks.guests, '',
        'You can send that link to anyone who cannot be there, too.', '', 'Read every wish in your private library (keep this link to yourselves):', wishLinks.couple, '',
        `The library stays open until ${order.wishUntil}, twelve months after your wedding. Print or save the wishes you love before then.`, '', 'With love,', 'Lettres de Manam'].join('\n')
    }).catch(() => {});
  }
  return { status: order.status, files: order.files, mail: mailConfigured(env), wishLinks };
}

// Digital letters: no files to make. The couple gets their invitation link and a private page for the replies.
async function deliverLettre(env, order, save) {
  if (!order.lettreKey) order.lettreKey = newLettreKey();
  const site = (env.SITE_URL || 'http://localhost:4321').replace(/\/$/, '');
  const link = `${site}/lettre.html?id=${order.id}`;
  const repliesLink = `${site}/lettre-replies.html?id=${order.id}&k=${order.lettreKey}`;
  order.lettreLink = link;
  const wishLinks = openWishLibrary(order, env.SITE_URL);
  const names = [order.name1, order.name2].filter(Boolean).join(' & ');
  const wish = (loadCatalog().SHOP.thankYouCard || {}).message;
  const result = await sendMail(env, {
    to: order.email,
    bcc: env.SHOP_EMAIL || undefined,
    subject: `Your digital letter is ready · ${names} · ${order.id}`,
    text: [
      `Dear ${order.fullName || 'friend'},`,
      '',
      'Your digital letter is ready to send. This is the link for your guests:',
      link,
      '',
      'To greet a guest by name on the envelope, add their name to the end of the link, for example:',
      `${link}&to=Marie%20%26%20Luc`,
      '',
      'Your guests reply on the invitation itself. See every reply here (this page is only for you two, please keep it private):',
      repliesLink,
      '',
      'Your letter also has a Wish Library: guests can leave you a wish from the letter. Read them here (private too):',
      wishLinks.couple,
      '',
      `Your order number is ${order.id}. If any wording needs changing, simply reply to this email and we will update your letter.`,
      '',
      ...(wish ? [`And from all of us: ${wish}`, ''] : []),
      'With love,',
      'Lettres de Manam'
    ].join('\n')
  });
  order.status = result.sent ? 'delivered' : 'letter ready, email not sent (' + result.reason + ')';
  order.deliveredAt = new Date().toISOString();
  save();
  return { status: order.status, link, repliesLink, mail: mailConfigured(env) };
}
