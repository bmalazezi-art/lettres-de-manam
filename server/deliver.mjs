// After payment: makes the files for an order and has them emailed.
// Digital orders: the customer receives their PDFs and phone images.
// Printed orders: you receive the print-ready PDFs, ready to send to your printer.
// Both run in the job queue (server/jobs.mjs): each step is saved, tried again when it fails, and never lost.
import { openDb, getOrder, changeOrder } from './db.mjs';
import { join, basename } from 'node:path';
import { existsSync, mkdirSync, renameSync, rmSync, readdirSync, statSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { renderOrder, renderThankYou } from './render.mjs';
import { isLettre, newLettreKey } from './lettre.mjs';
import { openWishLibrary } from './wishes.mjs';
import { enqueue, permanent, runOrderJobs, orderJobs, wasDone } from './jobs.mjs';
import { emailHandler, filesDir, guestId, siteUrl } from './emails.mjs';

const CLEANED = 'the wording of this order was deleted under the privacy policy';
const UNPAID = 'this order is not paid yet, so its files cannot be made';

function checkReady(order, id) {
  if (!order) throw permanent('Order not found: ' + id);
  if (order.cleanedAt) throw permanent(CLEANED);
  if (order.paymentStatus !== 'paid') throw permanent(UNPAID);
  return order;
}

// The job that makes an order's files.
export const filesHandler = ({ root, env, render = renderOrder, renderCard = renderThankYou }) => async (job) => {
  const id = job.order_id;
  let order = checkReady(getOrder(id), id);
  const emailAfter = job.payload.email !== false;
  if (isLettre(order)) return { detail: 'letter activated', commit: () => activateLetter(env, id, emailAfter) };

  // The Wish Library: its private key, and the link the QR code on the sign points to.
  order = changeOrder(id, (o) => (openWishLibrary(o, siteUrl(env)) ? undefined : false));

  // Made in a folder of its own and only then put in place, so a failed try never leaves half an order
  // behind or damages files that are already there.
  const base = join(root, 'orders', 'files');
  const tmp = join(base, `.making-${order.id}-${job.id}`);
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  let files;
  try {
    const digital = order.format === 'digital';
    files = await render(root, order, tmp, digital ? ['pdf', 'png'] : ['pdf']);
    // Every printed box gets a "Merci" card with the couple's names.
    if (!digital) files.push(...(await renderCard(root, order, tmp)));
    if (!files.length || files.some((f) => !existsSync(f.path))) throw new Error('Some files were not made.');
  } catch (e) { rmSync(tmp, { recursive: true, force: true }); throw e; }

  return {
    detail: `${files.length} files`,
    commit() {
      const now = getOrder(id);
      if (now.cleanedAt || now.paymentStatus !== 'paid') { // deleted or refunded while we were working
        rmSync(tmp, { recursive: true, force: true });
        return;
      }
      const dir = filesDir(root, id), old = `${tmp}-old`;
      if (existsSync(dir)) renameSync(dir, old);
      try { renameSync(tmp, dir); } catch (e) { if (existsSync(old)) renameSync(old, dir); throw e; }
      rmSync(old, { recursive: true, force: true });
      changeOrder(id, (o) => {
        o.files = files.map((f) => ({ piece: f.piece, kind: f.kind, file: basename(f.path) }));
        o.filesAt = new Date().toISOString();
        // Only moves the order forward: making files again for a shipped order leaves it shipped.
        if (/^(paid|files ready)/.test(o.status || '')) o.status = o.format === 'digital' ? 'files ready' : 'ready to print';
      });
      if (emailAfter) enqueue(id, 'email', 'delivery', { by: job.created_by });
      if (now.wishKey && emailAfter && !wasDone(id, 'wishes')) enqueue(id, 'email', 'wishes', { by: job.created_by });
    }
  };
};

// Digital letters: no files to make. The couple gets their invitation link and a private page for the replies.
function activateLetter(env, id, emailAfter) {
  changeOrder(id, (o) => {
    if (o.cleanedAt || o.paymentStatus !== 'paid') return false;
    if (!o.lettreKey) o.lettreKey = newLettreKey();
    o.lettreLink = `${siteUrl(env)}/lettre.html?id=${guestId(o)}`;
    openWishLibrary(o, siteUrl(env));
    if (/^paid/.test(o.status || '')) o.status = 'letter ready';
  });
  if (emailAfter) enqueue(id, 'email', 'delivery', { by: 'payment' });
}

export const newAccessKey = () => randomBytes(32).toString('base64url');
export const newGuestKey = () => 'g' + randomBytes(12).toString('hex').slice(0, 20);

export const jobHandlers = (ctx) => ({ files: filesHandler(ctx), email: emailHandler(ctx) });

// Half-made folders left by a crash.
export function clearHalfMade(root) {
  const base = join(root, 'orders', 'files');
  if (existsSync(base)) for (const f of readdirSync(base)) if (f.startsWith('.making-') && Date.now() - statSync(join(base, f)).mtimeMs > 3600e3) rmSync(join(base, f), { recursive: true, force: true });
}

// Makes and sends one order now, and waits for it (npm run deliver -- LM-…).
export async function deliverOrder(root, env, orderId, ctx = {}) {
  openDb(root);
  const id = String(orderId).replace(/[^\w-]/g, '');
  checkReady(getOrder(id), orderId);
  enqueue(id, 'files', 'files', { by: 'npm run deliver', payload: { email: true } });
  await runOrderJobs(id, jobHandlers({ root, env, ...ctx }));
  const o = getOrder(id);
  return { status: o.status, pdfStatus: o.pdfStatus, emailStatus: o.emailStatus, files: o.files || [], link: o.lettreLink, problems: orderJobs(id).filter((j) => j.last_error && j.status !== 'done' && j.status !== 'cancelled').map((j) => `${j.name}: ${j.last_error}`) };
}
