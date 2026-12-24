// Work that happens after a payment: making the files and sending the emails.
// Each piece of work is a row in the database (table `jobs`), so nothing is lost when the server
// restarts, nothing is done twice, and every try is written down (table `job_attempts`).
import { randomBytes } from 'node:crypto';
import { transaction, getOrder, saveOrder } from './db.mjs';
import * as log from './log.mjs';

const MIN = 60e3;
// How long to wait before each new try. After the last one the job is "failed" and waits for you in /admin.
const RETRY = { files: [1 * MIN, 5 * MIN], email: [1 * MIN, 5 * MIN, 30 * MIN, 120 * MIN] };
const LEASE = 20 * MIN; // a job "running" longer than this was interrupted

const me = `${process.pid}-${randomBytes(4).toString('hex')}`;
const nowIso = (plus = 0) => new Date(Date.now() + plus).toISOString();
const wakers = new Set();
const wake = () => { for (const w of wakers) w(); };

// Errors a handler can throw:  permanent = trying again will not help;  uncertain = it may have worked.
export const permanent = (message) => Object.assign(new Error(message), { permanent: true });

/** Adds work. If the same work is already waiting or running, nothing is added. */
export function enqueue(orderId, kind, name, { by = 'system', payload = {} } = {}) {
  const out = transaction((db) => {
    const active = db.prepare("SELECT id FROM jobs WHERE order_id = ? AND kind = ? AND name = ? AND status IN ('queued','running')").get(orderId, kind, name);
    if (active) return { id: active.id, created: false };
    const r = db.prepare('INSERT INTO jobs (order_id, kind, name, max_attempts, run_at, created_at, created_by, payload) VALUES (?,?,?,?,?,?,?,?)')
      .run(orderId, kind, name, RETRY[kind].length + 1, nowIso(), nowIso(), by, JSON.stringify(payload));
    // A new try replaces older failed ones of the same work.
    db.prepare("UPDATE jobs SET status = 'cancelled' WHERE order_id = ? AND kind = ? AND name = ? AND status = 'failed'").run(orderId, kind, name);
    setOrderState({ order_id: orderId, kind, name }, 'pending');
    return { id: Number(r.lastInsertRowid), created: true };
  });
  setImmediate(wake);
  return out;
}

// Keeps the order's own pdfStatus / emailStatus in step with its jobs.
function setOrderState(job, state) {
  const order = getOrder(job.order_id);
  if (!order || order.cleanedAt) return;
  if (job.kind === 'files') { if (order.pdfStatus === 'not_needed') return; order.pdfStatus = state; }
  else if (job.name === 'delivery') order.emailStatus = state === 'completed' ? 'sent' : state;
  else return;
  saveOrder(order);
}

// Takes the next job. Two workers can never take the same one.
function claim(kind, orderId = null) {
  return transaction((db) => {
    const job = db.prepare(`UPDATE jobs SET status = 'running', attempts = attempts + 1, started_at = ?, worker = ?
      WHERE id = (SELECT id FROM jobs WHERE kind = ? AND status = 'queued' AND run_at <= ? AND (? IS NULL OR order_id = ?) ORDER BY run_at, id LIMIT 1)
      RETURNING *`).get(nowIso(), me, kind, nowIso(), orderId, orderId);
    if (!job) return null;
    const a = db.prepare('INSERT INTO job_attempts (job_id, order_id, started_at) VALUES (?,?,?)').run(job.id, job.order_id, nowIso());
    setOrderState(job, 'processing');
    return { ...job, payload: JSON.parse(job.payload || '{}'), attemptId: Number(a.lastInsertRowid) };
  });
}

function succeed(job, result) {
  transaction((db) => {
    // The job, the order and any next step are saved together.
    const cur = db.prepare("SELECT status, worker FROM jobs WHERE id = ?").get(job.id);
    if (!cur || cur.status !== 'running' || cur.worker !== me) throw Object.assign(new Error('This job was taken over by another worker.'), { takenOver: true });
    db.prepare("UPDATE jobs SET status = 'done', finished_at = ?, last_error = NULL WHERE id = ?").run(nowIso(), job.id);
    db.prepare('UPDATE job_attempts SET finished_at = ?, ok = 1, detail = ? WHERE id = ?').run(nowIso(), result.detail || null, job.attemptId);
    setOrderState(job, 'completed');
    if (result.commit) result.commit();
  });
  log.info(job.kind === 'files' ? 'files_ready' : 'email_accepted', { order: job.order_id, job: job.name, attempt: job.attempts });
}

function fail(job, err) {
  if (err.takenOver) return;
  const message = log.safeText(err.message || err);
  const again = !err.permanent && !err.uncertain && job.attempts < job.max_attempts;
  const wait = again ? RETRY[job.kind][Math.min(job.attempts, RETRY[job.kind].length) - 1] : 0;
  const text = err.uncertain ? 'The connection broke while the email was being sent, so it may or may not have arrived. Ask the customer before sending it again. (' + message + ')' : message;
  transaction((db) => {
    db.prepare('UPDATE jobs SET status = ?, run_at = ?, finished_at = ?, last_error = ? WHERE id = ?').run(again ? 'queued' : 'failed', nowIso(wait), again ? null : nowIso(), text, job.id);
    db.prepare('UPDATE job_attempts SET finished_at = ?, ok = 0, error = ? WHERE id = ?').run(nowIso(), text, job.attemptId);
    setOrderState(job, again ? 'pending' : 'failed');
  });
  log.error(job.kind === 'files' ? 'files_failed' : 'email_failed', { order: job.order_id, job: job.name, attempt: job.attempts, will_retry: again, error: message });
}

async function runOne(job, handlers) {
  try { succeed(job, (await handlers[job.kind](job)) || {}); } catch (e) { fail(job, e); }
}

function workerAlive(worker) {
  const [pid, tag] = String(worker || '').split('-');
  if (Number(pid) === process.pid) return `${pid}-${tag}` === me;
  try { process.kill(Number(pid), 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

// Jobs that were running when the server stopped. Files are simply made again. An email may already have
// left, so it is not sent a second time by itself: it shows up in /admin for you to decide.
export function recoverJobs() {
  const stuck = transaction((db) => db.prepare("SELECT * FROM jobs WHERE status = 'running'").all())
    .filter((j) => !workerAlive(j.worker) || (j.worker !== me && Date.now() - Date.parse(j.started_at) > LEASE));
  for (const j of stuck) {
    transaction((db) => {
      const a = db.prepare('SELECT id FROM job_attempts WHERE job_id = ? AND ok IS NULL ORDER BY id DESC').get(j.id);
      const again = j.kind === 'files' && j.attempts < j.max_attempts;
      const text = j.kind === 'files' ? 'The server stopped while the files were being made.' : 'The server stopped while this email was being sent, so it may or may not have arrived. Ask the customer before sending it again.';
      db.prepare('UPDATE jobs SET status = ?, run_at = ?, finished_at = ?, last_error = ? WHERE id = ?').run(again ? 'queued' : 'failed', nowIso(), again ? null : nowIso(), text, j.id);
      if (a) db.prepare('UPDATE job_attempts SET finished_at = ?, ok = 0, error = ? WHERE id = ?').run(nowIso(), text, a.id);
      setOrderState(j, again ? 'pending' : 'failed');
    });
    log.warn('job_interrupted', { order: j.order_id, job: j.name });
  }
  return stuck.length;
}

// Runs in the server: one job of each kind at a time (Chrome needs a lot of memory).
export function startWorker(handlers, { pollMs = 5000 } = {}) {
  let stopped = false;
  const busy = { files: null, email: null };
  recoverJobs();
  const run = (kind) => {
    if (stopped || busy[kind]) return;
    let job;
    try { job = claim(kind); } catch (e) { log.error('queue_problem', { error: e }); return; }
    if (!job) return;
    busy[kind] = runOne(job, handlers).catch((e) => log.error('queue_problem', { error: e })).finally(() => { busy[kind] = null; run(kind); });
  };
  const tick = () => { run('files'); run('email'); };
  wakers.add(tick);
  const timer = setInterval(tick, pollMs);
  const rescue = setInterval(() => { try { recoverJobs(); } catch (e) { log.error('queue_problem', { error: e }); } }, 5 * MIN);
  timer.unref(); rescue.unref();
  setImmediate(tick);
  return {
    // Takes no new work and waits for what is running.
    async stop() { stopped = true; wakers.delete(tick); clearInterval(timer); clearInterval(rescue); await Promise.all([busy.files, busy.email]); }
  };
}

// Does all work of one order now (npm run deliver, tests). If the server already took a job, waits for it.
export async function runOrderJobs(orderId, handlers, { waitMs = 5 * MIN } = {}) {
  const until = Date.now() + waitMs;
  for (;;) {
    const job = claim('files', orderId) || claim('email', orderId);
    if (job) { await runOne(job, handlers); continue; }
    const running = transaction((db) => db.prepare("SELECT COUNT(*) AS n FROM jobs WHERE order_id = ? AND status = 'running'").get(orderId).n);
    if (!running || Date.now() > until) return;
    await new Promise((r) => setTimeout(r, 500));
  }
}

// ---- For the admin page
export const orderJobs = (orderId) => transaction((db) => db.prepare('SELECT * FROM jobs WHERE order_id = ? ORDER BY id').all(orderId));
export const orderAttempts = (orderId) => transaction((db) => db.prepare('SELECT a.*, j.kind, j.name FROM job_attempts a JOIN jobs j ON j.id = a.job_id WHERE a.order_id = ? ORDER BY a.id').all(orderId));
export const failedJobs = () => transaction((db) => db.prepare("SELECT * FROM jobs WHERE status = 'failed' ORDER BY id").all());
export const activeJobs = () => transaction((db) => db.prepare("SELECT * FROM jobs WHERE status IN ('queued','running') ORDER BY id").all());
export const wasDone = (orderId, name) => transaction((db) => Boolean(db.prepare("SELECT 1 FROM jobs WHERE order_id = ? AND name = ? AND status = 'done'").get(orderId, name)));

// Tries a failed job again, with a fresh set of tries.
export function retryJob(jobId, by = 'admin') {
  const j = transaction((db) => db.prepare("SELECT * FROM jobs WHERE id = ? AND status = 'failed'").get(Number(jobId)));
  return j ? enqueue(j.order_id, j.kind, j.name, { by, payload: JSON.parse(j.payload || '{}') }) : null;
}
// "I dealt with this myself": the failed job no longer asks for attention.
export function dismissJob(jobId) {
  return transaction((db) => db.prepare("UPDATE jobs SET status = 'cancelled' WHERE id = ? AND status = 'failed'").run(Number(jobId)).changes > 0);
}
