// What needs a person: shown at the top of /admin.
import { statfsSync } from 'node:fs';
import { join } from 'node:path';
import { listOrders } from './db.mjs';
import { failedJobs, activeJobs } from './jobs.mjs';
import { EMAIL_LABELS } from './emails.mjs';
import { isLettre } from './lettre.mjs';

const health = { backupError: null, backupAt: null };
export const backupWorked = () => { health.backupAt = new Date().toISOString(); health.backupError = null; };
export const backupFailed = (message) => { health.backupError = message; };

// Reasons per order: Map of order number → list of texts.
export function attentionList(orders = listOrders()) {
  const jobs = failedJobs(), active = new Set(activeJobs().map((j) => j.order_id));
  const out = new Map();
  for (const o of orders) {
    const why = [];
    if (o.attention) why.push(o.attention);
    for (const j of jobs) if (j.order_id === o.id) why.push(j.kind === 'files' ? 'The files could not be made: ' + j.last_error : `Email not sent (${EMAIL_LABELS[j.name] || j.name}): ${j.last_error}`);
    const started = isLettre(o) ? o.lettreKey : o.pdfStatus !== 'pending';
    if (o.paymentStatus === 'paid' && !started && !o.cleanedAt && !active.has(o.id) && o.status !== 'cancelled' && !why.length && !/^(shipped|delivered|completed)/.test(o.status || '')) why.push('Paid, but nothing was made yet. Open it and press "Make the files".');
    if (why.length) out.set(o.id, why);
  }
  return out;
}

// Problems with the shop itself.
export function shopWarnings(root) {
  const out = [];
  try {
    const s = statfsSync(join(root, 'data')), free = s.bavail * s.bsize;
    if (free < 1024 ** 3) out.push(`Only ${Math.round(free / 1024 ** 2)} MB of disk space is free. New orders and files may fail to save. Make room soon.`);
  } catch { /* not available here */ }
  if (health.backupError) out.push('The last database backup failed: ' + health.backupError);
  return out;
}
