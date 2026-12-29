// Your private admin page: /admin
// Behind a sign-in (server/auth.mjs). Shows every order, the customer's wording, the shipping address and
// the files, lets you confirm payments, try failed work again, and mark orders as printing / shipped.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { clientIp, readBody } from './net.mjs';
import { sameOrigin } from './auth.mjs';
import { signInPage, lockedPage } from './signin.mjs';
import { openDb, listOrders, getOrder, changeOrder, backupDb, verifyBackup, transaction } from './db.mjs';
import { confirmPayment, recordRefund, paymentEvents, centsOf, addAttention } from './payments.mjs';
import { enqueue, orderJobs, orderAttempts, failedJobs, retryJob, dismissJob } from './jobs.mjs';
import { attentionList, shopWarnings, backupWorked, backupFailed } from './attention.mjs';
import { EMAIL_LABELS, orderUrl, guestId } from './emails.mjs';
import * as log from './log.mjs';
import { cleanupPlan, cleanOrder, cleanBackups, dueAt } from './cleanup.mjs';
import { wishCount } from './wishes.mjs';
import { mailConfigured } from './mailer.mjs';
import { isLettre, replyCount } from './lettre.mjs';
import { statsSummary, ownDevice } from './stats.mjs';
import { listSubscribers } from './promo.mjs';

const LETTER_FIELDS = [['name1', 'Partner 1 (first name)', 40], ['name2', 'Partner 2 (first name)', 40], ['hosts', 'Line above the names', 90], ['weddingDate', 'Date (YYYY-MM-DD)', 10], ['weddingTime', 'Time (HH:MM)', 5],
  ['ceremony', 'Venue', 80], ['town', 'Town & country', 80], ['venueAddress', 'Address for the map', 160], ['rsvpBy', 'Reply by (YYYY-MM-DD)', 10],
  ['programme', 'Programme (one per line)', 1200], ['story', 'Story (one chapter per line)', 2000], ['details', 'Details (Topic: text, one per line)', 3000], ['menu', 'Newspaper menu (Course: dish, one per line)', 1000],
  ['opensOn', 'Keep sealed until (YYYY-MM-DD, optional)', 10], ['video', 'Video message (YouTube or Vimeo link)', 300], ['thanks', 'Thank-you note, shown after the wedding', 2400], ['gallery', 'Link to all their photos (after the wedding)', 300],
  ['guestNotes', 'Personal notes (Name: note, one per line)', 6000], ['attireCode', 'Dress code (blacktie, formal, cocktail or garden)', 10], ['attireColours', 'Guest colours (e.g. champagne,sage,navy)', 120], ['attireAvoid', 'Dress code: kindly avoid', 40], ['attireNote', 'Dress code: short note', 60]];

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const safeId = (id) => String(id).replace(/[^\w-]/g, '');
const money = (n, c = 'EUR') => (n == null ? '—' : (c === 'EUR' ? '€' : c + ' ') + Number(n).toFixed(2));
const when = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

const UNPAID = ['awaiting payment', 'awaiting bank transfer', 'cancelled'];
const AFTER_PAYMENT = ['paid', 'ready to print', 'printing', 'shipped', 'delivered', 'completed', 'cancelled'];
// Only a confirmed payment opens the later steps. An order becomes paid under "Payment", never here.
const statusesFor = (o) => { const list = o.paymentStatus === 'paid' ? AFTER_PAYMENT : UNPAID; return list.includes(o.status) ? list : [o.status, ...list]; };

// "219,48", "219.48", "€ 1.219,48" → cents, or null
export function parseCents(v) {
  let s = String(v || '').replace(/[^\d.,-]/g, '');
  const at = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  if (at >= 0 && s.length - at - 1 <= 2) s = s.slice(0, at).replace(/[.,]/g, '') + '.' + s.slice(at + 1); else s = s.replace(/[.,]/g, '');
  return /^\d+(\.\d{0,2})?$/.test(s) ? Math.round(Number(s) * 100) : null;
}

// Spreadsheet programs run cells that start with these signs as formulas. A customer could type one, so make it text.
const plainCell = (v) => { const s = String(v ?? ''); return /^[=@\t\r]/.test(s) || /^[+-](?![\d\s()/.-]*$)/.test(s) ? "'" + s : s; };

const tone = (s = '') => (/cancel|check|fail/i.test(s) ? 'bad' : /awaiting|pending|received/i.test(s) ? 'wait' : /shipped|delivered|completed/i.test(s) ? 'done' : 'todo');

function layout(title, body, signedIn = true) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${esc(title)} · Admin · Lettres de Manam</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500&family=EB+Garamond:ital,wght@0,400;0,500;1,400&display=swap">
<style>
:root{--ivory:#F7F2EA;--linen:#EFE7DA;--ink:#2E2522;--soft:#4E443B;--taupe:#8C7356;--line:#DCCFBD;--bordeaux:#5A1E29}
*{box-sizing:border-box}body{margin:0;background:var(--ivory);color:var(--ink);font-family:'EB Garamond',Georgia,serif;font-size:17px;line-height:1.5}
a{color:var(--bordeaux)}header{background:var(--bordeaux);color:#F2E8DA;padding:16px max(16px,4vw);display:flex;flex-wrap:wrap;gap:8px 24px;align-items:baseline;justify-content:space-between}
header b{font-family:'Cormorant Garamond',serif;font-size:24px;letter-spacing:.24em;font-weight:500}header a{color:#F2E8DA}
main{max-width:1240px;margin:0 auto;padding:28px max(16px,4vw) 80px}
h1{font-family:'Cormorant Garamond',serif;font-weight:400;font-size:40px;margin:0 0 18px}
h2{font-family:'Cormorant Garamond',serif;font-weight:500;font-size:26px;margin:28px 0 10px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:24px}
.card{background:#FBF8F3;border:1px solid var(--line);padding:14px 16px}.card span{display:block;font-size:13px;letter-spacing:.14em;color:var(--taupe)}.card b{font-family:'Cormorant Garamond',serif;font-size:30px;font-weight:500}
.filters{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px}.filters a{text-decoration:none;border:1px solid var(--line);padding:5px 12px;font-size:14px;color:var(--soft)}.filters a.on{border-color:var(--bordeaux);color:var(--bordeaux);background:#FBF6F0}
.table{overflow-x:auto;border:1px solid var(--line);background:#FBF8F3}table{border-collapse:collapse;width:100%;min-width:860px}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top;font-variant-numeric:tabular-nums}th{font-size:13px;letter-spacing:.12em;color:var(--taupe);font-weight:500}
tr:hover td{background:#F8F1E8}
.pill{display:inline-block;padding:2px 10px;border-radius:999px;font-size:14px;white-space:nowrap}
.pill.todo{background:#5A1E29;color:#F7F2EA}.pill.wait{background:#EFE7DA;color:#6E6158}.pill.done{background:#DDE6D3;color:#3E4A2E}.pill.bad{background:#F6D9D9;color:#8B1E2B}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px}
dl{margin:0;display:grid;grid-template-columns:150px 1fr;gap:6px 14px;background:#FBF8F3;border:1px solid var(--line);padding:16px}dt{color:var(--taupe);font-size:15px}dd{margin:0;white-space:pre-wrap;word-break:break-word}
form.inline{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;background:#FBF8F3;border:1px solid var(--line);padding:16px}
label{display:flex;flex-direction:column;gap:4px;font-size:14px;color:var(--soft)}input,select{font:inherit;padding:8px 10px;border:1px solid var(--line);background:#fff;min-width:180px}
button{font:inherit;font-size:15px;letter-spacing:.12em;background:var(--bordeaux);color:#F7F2EA;border:0;padding:10px 18px;cursor:pointer}button.line{background:none;color:var(--bordeaux);border:1px solid var(--bordeaux)}
ul.files{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:6px}.note{color:var(--soft);font-style:italic}
.alert{background:#F6D9D9;border:1px solid #D9A3A3;color:#5E1420;padding:14px 18px;margin-bottom:18px}.alert b{display:block;letter-spacing:.12em;font-size:14px;margin-bottom:4px}.alert form{display:inline-block;margin:6px 8px 0 0}.mini td,.mini th{padding:6px 10px;font-size:15px}label.tick{flex-direction:row;align-items:center;gap:8px}label.tick input{min-width:0}
.empty{padding:40px;text-align:center;color:var(--soft);background:#FBF8F3;border:1px solid var(--line)}
</style></head><body><header><b>LETTRES DE MANAM</b>${signedIn ? '<nav><a href="/admin">All orders</a> · <a href="/" target="_blank" rel="noopener">View shop</a><form method="post" action="/admin/logout" style="display:inline;margin:0 0 0 14px"><button class="line" type="submit" style="padding:4px 12px;color:#F2E8DA;border-color:#F2E8DA">SIGN OUT</button></form></nav>' : ''}</header><main>${body}</main></body></html>`;
}

const day = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

const PAYMENT = { pending: ['Not paid', 'wait'], paid: ['Paid', 'done'], failed: ['Payment failed', 'bad'], refunded: ['Refunded', 'bad'] };
const FILES = { pending: ['Files waiting', 'wait'], processing: ['Making files', 'wait'], completed: ['Files made', 'done'], failed: ['Files failed', 'bad'], not_needed: ['No files needed', 'wait'] };
const EMAIL = { pending: ['Email waiting', 'wait'], processing: ['Sending email', 'wait'], sent: ['Email accepted', 'done'], failed: ['Email failed', 'bad'] };
const pill = ([text, kind]) => `<span class="pill ${kind}">${text}</span>`;
const threePills = (o) => [pill(PAYMENT[o.paymentStatus]) + (o.paymentTest ? ' <span class="pill bad">TEST</span>' : ''), ...(o.paymentStatus === 'paid' ? [o.pdfStatus === 'not_needed' ? '' : pill(FILES[o.pdfStatus]), pill(EMAIL[o.emailStatus])] : [])].filter(Boolean).join(' ');
const isPaid = (o) => o.paymentStatus === 'paid' && !o.paymentTest;

function listPage(orders, filter, plan, attention, warnings) {
  const paid = orders.filter((o) => o.paymentStatus === 'paid');
  const month = new Date().toISOString().slice(0, 7);
  const real = paid.filter(isPaid); // test payments are not income
  const thisMonth = real.filter((o) => String(o.paidAt || o.submittedAt || '').startsWith(month));
  const todo = paid.filter((o) => /^paid|ready to print|printing/.test(o.status || ''));
  const sum = (list) => list.reduce((s, o) => s + (Number(o.amountToPay) || 0) - (Number(o.refundedAmount) || 0), 0);
  const shown = filter === 'todo' ? todo : filter === 'paid' ? paid : filter === 'unpaid' ? orders.filter((o) => ['pending', 'failed'].includes(o.paymentStatus) && o.status !== 'cancelled') : filter === 'attention' ? orders.filter((o) => attention.has(o.id)) : orders;
  const f = (key, label) => `<a href="/admin${key ? '?show=' + key : ''}" class="${(filter || '') === key ? 'on' : ''}">${label}</a>`;
  const rows = shown.map((o) => `<tr>
    <td><a href="/admin/order/${esc(o.id)}"><b>${esc(o.id)}</b></a><br><span class="note">${when(o.submittedAt)}</span></td>
    <td><span class="pill ${tone(o.status)}">${esc(o.status)}</span><br><span style="font-size:13px;line-height:2.1">${threePills(o)}</span></td>
    <td>${esc(o.fullName)}<br><span class="note">${esc(o.email)}</span></td>
    <td>${esc(o.suite)}<br><span class="note">${esc(o.colourway)}</span></td>
    <td>${o.format === 'digital' ? 'Digital' : 'Printed × ' + esc(o.quantity)}</td>
    <td>${esc(o.country || '—')}</td>
    <td>${money(o.amountToPay, o.currency)}</td></tr>`).join('');
  const emails = failedJobs().filter((j) => j.kind === 'email').length;
  return layout('Orders', `<h1>Orders</h1>
  ${warnings.map((w) => `<div class="alert"><b>THE SHOP</b>${esc(w)}</div>`).join('')}
  ${attention.size ? `<div class="alert"><b>NEEDS YOUR ATTENTION (${attention.size})</b>${[...attention].slice(0, 12).map(([id, why]) => `<div><a href="/admin/order/${esc(id)}">${esc(id)}</a>: ${esc(why[0])}${why.length > 1 ? ` (+${why.length - 1} more)` : ''}</div>`).join('')}${attention.size > 12 ? '<a href="/admin?show=attention">See all</a>' : ''}
    ${emails > 1 ? `<form method="post" action="/admin/retry-emails"><button class="line" type="submit">SEND ALL ${emails} FAILED EMAILS AGAIN</button></form>` : ''}</div>` : ''}
  <div class="cards">
    <div class="card"><span>TO DO NOW</span><b>${todo.length}</b></div>
    <div class="card"><span>PAID ORDERS</span><b>${paid.length}</b></div>
    <div class="card"><span>EARNED THIS MONTH</span><b>${money(sum(thisMonth))}</b></div>
    <div class="card"><span>EARNED IN TOTAL</span><b>${money(sum(real))}</b></div>
  </div>
  <div style="display:flex;flex-wrap:wrap;gap:10px;margin:-6px 0 18px"><a href="/admin/stats" style="text-decoration:none"><button class="line" type="button">VISITORS</button></a><a href="/admin/subscribers" style="text-decoration:none"><button class="line" type="button">EMAIL SIGN-UPS</button></a><a href="/admin/export.csv" style="text-decoration:none"><button class="line" type="button">EXPORT TO EXCEL</button></a><form method="post" action="/admin/backup" style="margin:0"><button class="line" type="submit">BACK UP NOW</button></form></div>
  ${plan.due.length || plan.soon.length ? `<div class="card" style="margin-bottom:18px"><span>PERSONAL DETAILS DELETED SOON</span>
    <p class="note" style="margin:6px 0">Their wording, guest lists and files are deleted by themselves on these dates, as the privacy policy promises. Open a printed or digital order to keep it for a reprint.</p>
    ${[...plan.due, ...plan.soon].map(({ order, due }) => `<div><a href="/admin/order/${esc(order.id)}">${esc(order.id)}</a> · ${esc(order.fullName || '')} · ${due <= Date.now() ? 'today' : day(due)}</div>`).join('')}</div>` : ''}
  <div class="filters">${f('', 'All')}${f('todo', 'To do')}${f('paid', 'Paid')}${f('unpaid', 'Not paid yet')}${f('attention', 'Needs attention')}</div>
  ${shown.length ? `<div class="table"><table><thead><tr><th>ORDER</th><th>STATUS</th><th>CUSTOMER</th><th>SUITE</th><th>FORMAT</th><th>COUNTRY</th><th>TOTAL</th></tr></thead><tbody>${rows}</tbody></table></div>`
    : '<div class="empty">No orders here yet. New orders appear here as soon as a customer orders.</div>'}`);
}

function letterSection(o) {
  const r = o._replies || { n: 0, g: 0 };
  return `<h2>Digital letter</h2>
  ${o.lettreKey ? `<dl><dt>Guests' link</dt><dd><a href="/lettre.html?id=${esc(guestId(o))}" target="_blank" rel="noopener">/lettre.html?id=${esc(guestId(o))}</a></dd>
    <dt>Couple's replies page</dt><dd><a href="/lettre-replies.html?id=${esc(guestId(o))}&k=${esc(o.lettreKey)}" target="_blank" rel="noopener">open (private)</a></dd>
    <dt>Replies</dt><dd>${r.n || 0} replies · ${r.g || 0} guests coming</dd>
    <dt>Thank-you photos</dt><dd>${(o.lettrePhotos || []).length} (the couple adds them on their replies page)</dd></dl>`
    : '<p class="note">Not active yet. It goes live by itself when the order is paid.</p>'}
  ${o.paymentStatus === 'paid' ? `<form method="post" action="/admin/order/${esc(o.id)}/${o.lettreKey ? 'email' : 'files'}" style="margin:12px 0 18px"><button class="line" type="submit">${o.lettreKey ? 'Email the couple their links again' : 'Activate the letter and email the couple'}</button></form>` : ''}
  <form method="post" action="/admin/order/${esc(o.id)}/letter" class="letter-edit" style="display:flex;flex-direction:column;gap:10px;max-width:640px">
    <p class="note">Change their wording here when they ask. Guests see the change at once; their link stays the same.</p>
    ${LETTER_FIELDS.map(([k, label, n]) => `<label>${esc(label)}${n > 400 ? `<textarea name="${k}" rows="4" style="width:100%">${esc(o[k] || '')}</textarea>` : `<input name="${k}" value="${esc(o[k] || '')}" maxlength="${n}" style="width:100%">`}</label>`).join('')}
    <label>Design<select name="design">${['bordeaux', 'olive', 'avion', 'riviera', 'post', 'postbordeaux', 'gazette'].map((d) => `<option ${(o.pieceIds || [])[0] === 'l_' + d ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
    <button type="submit">Save the wording</button>
  </form>`;
}

// When this order's personal details go, with "keep for a reprint" and "delete now" (when a customer asks).
function privacySection(o) {
  if (o.cleanedAt) return '';
  const due = dueAt(o), done = /^(shipped|delivered|completed)/.test(o.status || '');
  const text = due !== null ? `Deleted by itself on ${day(due)}.`
    : isLettre(o) ? (done ? 'This letter has no valid wedding date, so it will not be deleted by itself. Add the date above.' : 'Deleted twelve months after the wedding, once the letter is live.')
      : o.keepForReprint ? 'Kept for a reprint: it will not be deleted until you untick this.' : 'Deleted within three months after delivery. The clock starts when you mark the order as shipped (or delivered).';
  return `<h2>Personal details</h2><p class="note">${text} The sales record always stays.</p>
  ${isLettre(o) ? '' : `<form class="inline" method="post" action="/admin/order/${esc(o.id)}/keep"><label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="keep" value="1" ${o.keepForReprint ? 'checked' : ''} style="min-width:0"> Keep for a reprint (only if the customer asked)</label><button class="line" type="submit">Save</button></form>`}
  ${/^(paid|ready|printing)/.test(o.status || '') ? '' : `<form class="inline" method="post" action="/admin/order/${esc(o.id)}/forget" style="margin-top:12px"><label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="sure" value="1" required style="min-width:0"> The customer asked. Delete their wording, files${isLettre(o) ? ', letter, photos and guests\u2019 replies' : ' and photo'} for good</label><button type="submit">Delete now</button></form>`}`;
}

const EVENT = { paid: 'Payment confirmed', pending: 'Waiting', failed: 'Not paid', refused: 'Does not match', extra: 'Second payment', refunded: 'Refunded', partly_refunded: 'Partly refunded' };
const PROVIDER = { bank: 'Bank transfer', paysera: 'Paysera', cash: 'Cash', other: 'Other' };

function paymentSection(o, events) {
  const total = Number(o.amountToPay || 0).toFixed(2);
  const history = events.length ? `<div class="table" style="margin-top:12px"><table class="mini"><tr><th>WHEN</th><th>WHAT</th><th>HOW</th><th>REFERENCE</th><th>AMOUNT</th><th>NOTE</th></tr>${events.map((e) => `<tr><td>${when(e.at)}</td><td>${EVENT[e.event]}${e.test ? ' (TEST)' : ''}</td><td>${esc(PROVIDER[e.provider] || e.provider)}<br><span class="note">by ${esc(e.recorded_by)}</span></td><td>${esc(e.reference || '—')}</td><td>${e.amount_cents == null ? '—' : money(e.amount_cents / 100, e.currency)}</td><td>${esc(e.detail || '')}</td></tr>`).join('')}</table></div>` : '';
  const confirm = ['pending', 'failed'].includes(o.paymentStatus) ? `<p>Look in your bank account for <b>${money(o.amountToPay, o.currency)}</b> with the reference <b>${esc(o.id)}</b>. Fill this in only once the money is really there: ${o.format === 'digital' ? 'the customer then receives their order by email' : 'the print files are then made for you'}.</p>
  <form class="inline" method="post" action="/admin/order/${esc(o.id)}/paid">
    <label>How it was paid<select name="provider"><option value="bank">Bank transfer</option><option value="cash">Cash</option><option value="paysera">Paysera (checked by hand)</option><option value="other">Other</option></select></label>
    <label>Amount that arrived<input name="amount" inputmode="decimal" required placeholder="${total}" autocomplete="off"></label>
    <label>Bank's transaction number<input name="reference" maxlength="80" placeholder="from your bank statement" autocomplete="off"></label>
    <label>Note (optional)<input name="note" maxlength="200" autocomplete="off"></label>
    <label class="tick"><input type="checkbox" name="sure" value="1" required> I have seen this money in our account</label>
    <label class="tick"><input type="checkbox" name="less" value="1"> Accept it even if it is less than the total</label>
    <button type="submit">CONFIRM THE PAYMENT</button></form>` : '';
  const refund = o.paymentStatus === 'paid' ? `<details style="margin-top:12px"><summary>Refund</summary><p class="note">First send the money back in Paysera or at your bank. This form only writes it down: it does not move any money. A full refund also stops the customer's downloads and letter.</p>
  <form class="inline" method="post" action="/admin/order/${esc(o.id)}/refund">
    <label>Amount you sent back<input name="amount" inputmode="decimal" required placeholder="${(Number(total) - (o.refundedAmount || 0)).toFixed(2)}" autocomplete="off"></label>
    <label>Transaction number<input name="reference" maxlength="80" autocomplete="off"></label>
    <label>Reason<input name="note" maxlength="200" autocomplete="off"></label>
    <label class="tick"><input type="checkbox" name="sure" value="1" required> I have sent this money back</label>
    <button type="submit">WRITE DOWN THE REFUND</button></form></details>` : '';
  return `<h2 id="payment">Payment ${pill(PAYMENT[o.paymentStatus])}${o.paymentTest ? ' <span class="pill bad">TEST: no real money</span>' : ''}</h2>${confirm}${history}${refund}`;
}

// Files and emails: what was tried, when, and what went wrong.
function workSection(o, files, jobs, attempts, mailOn) {
  const id = esc(o.id), paid = o.paymentStatus === 'paid' && !o.cleanedAt;
  const label = (j) => (j.kind === 'files' ? (isLettre(o) ? 'Activate the letter' : 'Make the files') : EMAIL_LABELS[j.name] || j.name);
  const failed = jobs.filter((j) => j.status === 'failed'), waiting = jobs.filter((j) => ['queued', 'running'].includes(j.status));
  const filesPart = isLettre(o) || o.cleanedAt ? '' : `<h2 id="files">Files ${o.paymentStatus === 'paid' || files.length ? pill(FILES[o.pdfStatus]) : ''}</h2>
  ${files.length ? `<ul class="files">${files.map((f) => `<li><a href="/admin/files/${id}/${encodeURIComponent(f)}" target="_blank" rel="noopener">${esc(f)}</a></li>`).join('')}</ul>${o.filesAt ? `<p class="note">Made ${when(o.filesAt)}. Page size, fonts, pictures and the couple's names were checked.</p>` : ''}` : `<p class="note">${paid ? 'No files yet.' : 'They are made by themselves once the payment is confirmed, never before.'}</p>`}
  ${paid ? `<form method="post" action="/admin/order/${id}/files" style="margin-top:12px;display:flex;flex-wrap:wrap;gap:14px;align-items:center"><button class="line" type="submit">${files.length ? 'Make the files again' : 'Make the files'}</button><label class="tick"><input type="checkbox" name="email" value="1" ${files.length ? '' : 'checked'}> and email them ${o.format === 'digital' ? 'to the customer' : 'to you'}</label></form>` : ''}`;
  return `${filesPart}
  <h2 id="emails">Emails ${o.paymentStatus === 'paid' ? pill(EMAIL[o.emailStatus]) : ''}</h2>
  ${mailOn ? '' : '<p class="note">Email is not set up in .env yet, so nothing can be sent.</p>'}
  <p class="note">"Accepted" means your email provider took the email for that address. Nobody can promise that it was opened, or that it did not land in spam.</p>
  ${paid && !isLettre(o) && files.length ? `<form method="post" action="/admin/order/${id}/email" style="margin-bottom:12px"><button class="line" type="submit">Email the files ${o.format === 'digital' ? 'to the customer' : 'to you'} again</button></form>` : ''}
  ${failed.map((j) => `<div class="alert"><b>${esc(label(j)).toUpperCase()}: DID NOT WORK</b>${esc(j.last_error || '')}<br><form method="post" action="/admin/order/${id}/retry"><input type="hidden" name="job" value="${j.id}"><button type="submit">TRY AGAIN</button></form><form method="post" action="/admin/order/${id}/dismiss"><input type="hidden" name="job" value="${j.id}"><button class="line" type="submit">${j.name === 'delivery' && o.format === 'digital' ? 'THE CUSTOMER HAS IT: I SENT IT MYSELF' : 'I SOLVED THIS MYSELF'}</button></form></div>`).join('')}
  ${waiting.map((j) => `<p><b>${esc(label(j))}</b>: ${j.status === 'running' ? 'working on it now' : j.last_error ? `did not work yet (${esc(j.last_error)}). Tries again by itself at ${when(j.run_at)}` : 'about to start'}. <a href="/admin/order/${id}">Look again</a></p>`).join('')}
  ${attempts.length ? `<details><summary>Everything that was tried (${attempts.length})</summary><div class="table" style="margin-top:8px"><table class="mini"><tr><th>WHEN</th><th>WHAT</th><th>RESULT</th></tr>${attempts.map((a) => `<tr><td>${when(a.started_at)}</td><td>${esc(label(a))}</td><td>${a.ok === 1 ? (a.kind === 'email' ? 'Accepted by the email provider' : 'Done' + (a.detail ? ': ' + esc(a.detail) : '')) : a.ok === 0 ? 'Failed: ' + esc(a.error || '') : 'Running'}</td></tr>`).join('')}</table></div></details>` : ''}`;
}

function detailPage(o, { files, mailOn, message, events, jobs, attempts, page }) {
  const row = (label, value) => (value ? `<dt>${label}</dt><dd>${esc(value)}</dd>` : '');
  const opts = statusesFor(o).map((s) => `<option ${o.status === s ? 'selected' : ''}>${esc(s)}</option>`).join('');
  return layout(o.id, `<p><a href="/admin">← All orders</a></p>
  <h1>${esc(o.id)} <span class="pill ${tone(o.status)}" style="font-size:18px;vertical-align:middle">${esc(o.status)}</span></h1>
  ${message ? `<p class="note">${esc(message)}</p>` : ''}
  ${o.attention ? `<div class="alert"><b>PLEASE CHECK</b>${esc(o.attention)}<br><form method="post" action="/admin/order/${esc(o.id)}/dismiss"><button class="line" type="submit">I CHECKED THIS</button></form></div>` : ''}
  <div class="grid2">
    <div><h2>Order</h2><dl>
      ${row('Suite', o.suite)}${row('Colourway', o.colourway)}${row('Format', o.format === 'digital' ? 'Digital files' : 'Printed & posted')}
      ${row('Pieces', (o.pieces || []).join(', '))}${o.format !== 'digital' ? row('Quantity', String(o.quantity)) : ''}${o.printCounts ? row('Also printing', o.printCounts.join(' · ')) : o.guests ? row('Welcome cards', o.guests + ' (one per guest)') : ''}
      ${row(o.paymentStatus === 'paid' ? 'Total paid' : 'Total', money(o.amountToPay, o.currency))}${o.shippingCost ? row('Of which shipping', money(o.shippingCost, o.currency)) : ''}
      ${row('Ordered', when(o.submittedAt))}${row('Paid', o.paidAt ? when(o.paidAt) : '')}${row('Needed by', o.needBy)}
      ${row('Refunded', o.refundedAmount ? money(o.refundedAmount, o.currency) : '')}
    </dl></div>
    <div><h2>Customer</h2><dl>
      ${page ? `<dt>Their page</dt><dd><a href="${esc(page)}" target="_blank" rel="noopener">open (private link)</a></dd>` : ''}
      ${row('Name', o.fullName)}${row('Email', o.email)}${row('Phone', o.phone)}
      ${o.format !== 'digital' ? row('Ship to', [o.fullName, o.address, o.country].filter(Boolean).join('\n')) : row('Country', o.country)}
      ${row('Tracking', o.tracking)}${row('Shipped', o.shippedAt ? when(o.shippedAt) : '')}
    </dl></div>
  </div>
  ${o.cleanedAt ? `<p class="note">Their wording, files and any photos or replies were deleted on ${day(o.cleanedAt)}, as the privacy policy promises. The sales record is kept.</p>` : `<h2>Their wording</h2><dl>
    ${row('Partner 1', o.name1)}${row('Partner 2', o.name2)}${row('Hosts / families', o.hosts)}
    ${row('Date', o.weddingDate)}${row('Time', o.weddingTime)}${row('Ceremony', o.ceremony)}${row('Reception', o.reception)}
    ${row('Initials', o.initials)}${row('R.S.V.P. by', o.rsvpBy)}${row('Language', o.language)}${row('Details card', o.details)}${row('Notes', o.notes)}
  </dl>
  ${isLettre(o) ? letterSection(o) : ''}`}
  ${o.photoFile ? `<h2>Their photo</h2><a href="/admin/photo/${esc(o.id)}" target="_blank" rel="noopener"><img src="/admin/photo/${esc(o.id)}" alt="Customer photo" style="max-width:260px;max-height:340px;border:1px solid var(--line)"></a>` : ''}
  ${paymentSection(o, events)}
  ${workSection(o, files, jobs, attempts, mailOn)}
  <h2>Update</h2>
  <form class="inline" method="post" action="/admin/order/${esc(o.id)}/status">
    <label>Status<select name="status">${opts}</select></label>
    <label>Tracking number (when shipped)<input name="tracking" value="${esc(o.tracking || '')}" placeholder="e.g. 00340434…"></label>
    <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="notify" value="1" checked style="min-width:0"> Email the customer${mailOn ? '' : ' (email not set up yet)'}</label>
    <button type="submit">SAVE</button>
  </form>
  ${o.wishKey ? `<h2>Wish Library</h2><dl><dt>For guests</dt><dd><a href="/wishes.html?id=${esc(guestId(o))}" target="_blank" rel="noopener">/wishes.html?id=${esc(guestId(o))}</a></dd><dt>The couple's library</dt><dd><a href="/wishes.html?id=${esc(guestId(o))}&k=${esc(o.wishKey)}" target="_blank" rel="noopener">open (private)</a></dd><dt>Wishes</dt><dd>${o._wishes || 0}, open until ${esc(o.wishUntil || '')}</dd></dl>` : ''}
  ${privacySection(o)}`);
}

const DESIGNS = ['bordeaux', 'olive', 'avion', 'riviera', 'post', 'postbordeaux', 'gazette'];
const safeNext = (v) => (/^\/admin(?:[/?][\w\-/?=&.]*)?$/.test(String(v || '')) ? String(v) : '/admin');

// Returns true when the request is for the admin page. Every page and action below needs a signed-in session.
export function handleAdmin(req, res, ctx) {
  let url;
  try { url = new URL(req.url, 'http://x'); } catch { return false; }
  if (!/^\/admin(\/|$)/i.test(url.pathname)) return false;
  // The admin page needs no scripts at all, so none are allowed to run.
  res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader('Referrer-Policy', 'same-origin');
  answer(req, res, url, ctx).catch((e) => {
    if (e.gone) return;
    if (!e.httpStatus) log.error('admin_request_failed', { path: url.pathname, error: e });
    if (!res.headersSent) { res.writeHead(e.httpStatus || 500, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(layout('Problem', '<h1>Something went wrong</h1><p>Nothing was changed. <a href="/admin">Back to all orders</a></p>', false)); } else res.end();
  });
  return true;
}

async function answer(req, res, url, { env, root, auth }) {
  openDb(root);
  const ordersDir = join(root, 'orders');
  const parts = url.pathname.split('/').filter(Boolean); // ['admin', 'order', id, action]
  const send = (code, html, headers = {}) => { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...headers }); res.end(html); };
  const go = (where, headers = {}) => { res.writeHead(303, { Location: where, 'Cache-Control': 'no-store', ...headers }); res.end(); };
  const ip = clientIp(req), post = req.method === 'POST';
  if (!post && req.method !== 'GET' && req.method !== 'HEAD') return send(405, layout('Not possible', '<h1>Not possible</h1>', false));

  // ---- Signing in
  if (!auth.configured) return send(503, lockedPage());
  if (post && !sameOrigin(req)) { log.warn('admin_refused_other_site', { ip }); return send(403, layout('Refused', '<h1>Refused</h1>', false)); }
  const form = post ? new URLSearchParams(await readBody(req, 150000)) : null;
  const session = await auth.session(req);
  if (parts[1] === 'login') {
    if (!post) return session ? go('/admin') : send(200, signInPage(safeNext(url.searchParams.get('next'))));
    const user = (form.get('username') || '').trim().slice(0, 160), password = form.get('password') || '';
    const again = (code, message, headers) => send(code, signInPage(safeNext(form.get('next')), message, user), headers);
    if (auth.blocked(ip)) return again(429, 'Too many wrong tries. Please wait 15 minutes, then try again.', { 'Retry-After': '900' });
    if (!user || !password) return again(400, !user && !password ? 'Please type your username and password.' : !user ? 'Please type your username or email too.' : 'Please type your password too.'); // not a wrong try
    const cookie = await auth.signIn(user, password, ip);
    if (!cookie) return again(401, 'The username or the password is not right. Please try again.');
    return go(safeNext(form.get('next')), { 'Set-Cookie': cookie });
  }
  if (!session) return post ? send(401, signInPage('/admin', 'You were signed out. Nothing was changed. Please sign in and try again.')) : go('/admin/login?next=' + encodeURIComponent(safeNext(url.pathname + url.search)));
  res.setHeader('Set-Cookie', ownDevice(auth.secure)); // your own visits to the shop are not counted
  // Every form carries this session's own key, so no other website can press a button here for you.
  if (post && !auth.csrfOk(session, form.get('_key'))) { log.warn('admin_refused_form_key', { ip }); return send(403, layout('Refused', '<h1>Refused</h1><p>This page was too old. Nothing was changed. <a href="/admin">Back to all orders</a></p>')); }
  const show = (code, html) => send(code, html.replace(/(<form\b[^>]*method="post"[^>]*>)/g, `$1<input type="hidden" name="_key" value="${session.csrf}">`));
  if (post && parts[1] === 'logout') return go('/admin/login', { 'Set-Cookie': auth.signOut(session) });

  // ---- Lists
  if (parts.length === 1 && !post) {
    const note = url.searchParams.get('msg'), orders = listOrders();
    return show(200, listPage(orders, url.searchParams.get('show') || '', cleanupPlan(root), attentionList(orders), shopWarnings(root)).replace('<h1>Orders</h1>', () => '<h1>Orders</h1>' + (note ? `<p class="note">${esc(note)}</p>` : '')));
  }
  if (parts[1] === 'stats') {
    const days = [7, 30, 90, 365].includes(Number(url.searchParams.get('days'))) ? Number(url.searchParams.get('days')) : 30;
    const st = statsSummary(root, days);
    // Orders are compared from the first counted day on, so both numbers cover the same time.
    const start = st.since && st.since > st.from ? st.since : st.from;
    const orders = st.since ? listOrders().filter((o) => String(o.submittedAt || '') >= start) : [], paid = orders.filter((o) => isPaid(o));
    const steps = [['Visited the shop', st.visitors], ['Looked at a design', st.design], ['Opened the order form', st.form], ['Placed an order', orders.length], ['Paid', paid.length]];
    const top = Math.max(1, ...steps.map(([, n]) => n));
    const way = steps.map(([label, n]) => `<div style="display:grid;grid-template-columns:minmax(150px,210px) 1fr 48px;gap:12px;align-items:center;padding:5px 0"><span>${label}</span><span style="height:16px;background:var(--linen)"><span style="display:block;height:16px;width:${(n / top * 100).toFixed(1)}%;background:var(--bordeaux)"></span></span><b style="text-align:right">${n}</b></div>`).join('');
    const max = Math.max(1, ...st.perDay.map((r) => r.visitors));
    // One bar for every day since the first count, quiet days too.
    const byDay = new Map(st.perDay.map((r) => [r.day, r.visitors])), dates = [];
    for (let t = Date.parse(start); st.since && t <= Date.now(); t += 86400e3) dates.push(new Date(t).toISOString().slice(0, 10));
    const bars = dates.map((d) => { const n = byDay.get(d) || 0; return `<div title="${d}: ${n}" style="flex:1;min-width:0;max-width:28px;background:var(--bordeaux);opacity:.8;height:${n ? Math.max(2, Math.round((n / max) * 120)) : 0}px"></div>`; }).join('');
    const table = (rows, a, b, label) => `<table style="min-width:0"><tr><th>${label}</th><th style="text-align:right">${b === 'views' ? 'Page views' : 'Visits'}</th></tr>${rows.map((r) => `<tr><td>${esc(r[a])}</td><td style="text-align:right">${r[b]}</td></tr>`).join('') || '<tr><td colspan="2" class="note">Nothing yet.</td></tr>'}</table>`;
    show(200, layout('Visitors', `<p><a href="/admin">← Orders</a></p><h1>Visitors</h1>
      <p>${[7, 30, 90, 365].map((d) => d === days ? `<b>${d} days</b>` : `<a href="/admin/stats?days=${d}">${d} days</a>`).join(' · ')}</p>
<p style="font-size:22px"><b>${st.visitors}</b> real ${st.visitors === 1 ? 'person' : 'people'} · <b>${st.views}</b> page views · ${st.visitors ? Math.round(st.mobile / st.visitors * 100) : 0}% on a phone</p>
      <p class="note">${st.since ? `Counted this way since ${esc(day(st.since))}.` : 'Nobody counted yet.'} The older numbers also counted robots, so they are no longer shown.</p>
      <h2>The way to an order</h2><div style="max-width:640px;margin-bottom:24px">${way}</div>
      <h2>People per day</h2>
      <div style="display:flex;align-items:flex-end;gap:${dates.length > 90 ? 0 : 2}px;height:124px;border-bottom:1px solid var(--line);margin:10px 0 28px">${bars}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:28px">
      <div><h2>Where they came from</h2>${table(st.sources, 'source', 'visits', 'Source')}<p class="note">Add <code>?utm_source=tiktok</code> (or instagram, pinterest) to the link in your bio to see each one exactly. &ldquo;direct&rdquo; means the address was typed, or the app did not say where the person came from.</p></div>
      <div><h2>Pages they opened</h2>${table(st.pages, 'path', 'views', 'Page')}</div></div>
      <p class="note">A person is counted once a day, after they touch, scroll, click or type. Your own visits are left out in every browser where you have signed in here once, so do that on your phone too. Test orders do count. Nobody's IP address is saved.</p>`));
    return;
  }
  if (parts[1] === 'subscribers' || parts[1] === 'subscribers.csv') {
    const list = listSubscribers(root);
    if (parts[1] === 'subscribers.csv') {
      const rows = [['Email', 'Joined', 'From page', 'Unsubscribed'], ...list.map((r) => [r.email, r.created_at.slice(0, 10), r.source || '', r.unsubscribed_at ? r.unsubscribed_at.slice(0, 10) : ''])];
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="email-signups.csv"', 'Cache-Control': 'no-store' });
      res.end('\ufeff' + rows.map((r) => r.map((v) => `"${plainCell(v).replace(/"/g, '""')}"`).join(';')).join('\r\n'));
      return;
    }
    const active = list.filter((r) => !r.unsubscribed_at);
    show(200, layout('Email sign-ups', `<p><a href="/admin">← Orders</a></p><h1>Email sign-ups</h1>
      <p><b>${active.length}</b> people want your emails${list.length > active.length ? ` (${list.length - active.length} unsubscribed)` : ''}. <a href="/admin/subscribers.csv">Download the list</a> to import it into your email tool.</p>
      <table><tr><th>Email</th><th>Joined</th><th>From page</th><th></th></tr>${list.map((r) => `<tr><td>${esc(r.email)}</td><td>${esc(r.created_at.slice(0, 10))}</td><td>${esc(r.source || '')}</td><td>${r.unsubscribed_at ? 'unsubscribed' : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="note">No sign-ups yet.</td></tr>'}</table>
      <p class="note">Only write to people on this list who have not unsubscribed. An email tool such as Brevo or Mailchimp adds an unsubscribe link to every email for you.</p>`));
    return;
  }
  if (parts[1] === 'export.csv') {
    // Opens in Excel / Numbers / Google Sheets. Semicolons + BOM so Excel in Europe reads it correctly.
    const cols = [['Order', 'id'], ['Date', 'submittedAt'], ['Status', 'status'], ['Payment', 'paymentStatus'], ['Paid on', 'paidAt'], ['Payment reference', (o) => o.paymentRef || ''], ['Refunded', (o) => o.refundedAmount || ''], ['Format', 'format'], ['Suite', 'suite'], ['Colourway', 'colourway'],
      ['Pieces', (o) => (o.pieces || []).join(', ')], ['Quantity', 'quantity'], ['Welcome cards', (o) => o.guests || ''], ['Total', 'amountToPay'], ['Shipping', 'shippingCost'], ['Currency', 'currency'],
      ['Customer', 'fullName'], ['Email', 'email'], ['Phone', 'phone'], ['Address', 'address'], ['Country', 'country'], ['Tracking', 'tracking'],
      ['Partner 1', 'name1'], ['Partner 2', 'name2'], ['Wedding date', 'weddingDate'], ['Ceremony', 'ceremony'], ['Reception', 'reception'], ['Needed by', 'needBy'], ['Notes', 'notes']];
    const cell = (v) => { const s = plainCell(v).replace(/\r?\n/g, ' / '); return /[";]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const lines = [cols.map((c) => c[0]).join(';')].concat(listOrders().map((o) => cols.map(([, k]) => cell(typeof k === 'function' ? k(o) : o[k])).join(';')));
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="lettres-de-manam-orders-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' });
    res.end('\ufeff' + lines.join('\r\n'));
    return;
  }
  if (parts[1] === 'backup' && post) {
    try {
      const file = backupDb(), r = verifyBackup(file);
      backupWorked();
      return go('/admin?msg=' + encodeURIComponent(`Backup saved and checked (${r.orders} orders): data/backups/${basename(file)}`));
    } catch (e) { backupFailed(e.message); log.error('backup_failed', { error: e }); return go('/admin?msg=' + encodeURIComponent('The backup did not work: ' + e.message)); }
  }
  if (parts[1] === 'retry-emails' && post) {
    // Not the ones that may already have arrived: those are decided one by one.
    const again = failedJobs().filter((j) => j.kind === 'email' && !/may or may not have arrived/.test(j.last_error || ''));
    again.forEach((j) => retryJob(j.id));
    return go('/admin?msg=' + encodeURIComponent(`Trying ${again.length} email(s) again.`));
  }

  // ---- Private pictures and files
  if (parts[1] === 'photo' && parts[2]) {
    const o = getOrder(safeId(parts[2]));
    const file = o && o.photoFile ? join(ordersDir, basename(dirname(o.photoFile)), basename(o.photoFile)) : '';
    if (!file || !existsSync(file)) { send(404, layout('Not found', '<h1>No photo</h1>')); return; }
    res.writeHead(200, { 'Content-Type': file.endsWith('.png') ? 'image/png' : file.endsWith('.webp') ? 'image/webp' : 'image/jpeg', 'Cache-Control': 'no-store' });
    res.end(readFileSync(file));
    return;
  }
  if (parts[1] === 'files' && parts[2] && parts[3]) {
    let name = ''; try { name = basename(decodeURIComponent(parts[3])); } catch { /* not a file name */ }
    const file = join(ordersDir, 'files', safeId(parts[2]), name);
    if (!name || name.startsWith('.') || !safeId(parts[2]) || !existsSync(file) || !statSync(file).isFile()) return send(404, layout('Not found', '<h1>File not found</h1>'));
    res.writeHead(200, { 'Content-Type': file.endsWith('.pdf') ? 'application/pdf' : file.endsWith('.png') ? 'image/png' : 'application/octet-stream', 'Cache-Control': 'no-store' });
    return res.end(readFileSync(file));
  }

  // ---- One order
  if (parts[1] === 'order' && parts[2]) {
    const id = safeId(parts[2]);
    const order = getOrder(id);
    if (!order) return send(404, layout('Not found', '<h1>Order not found</h1><p><a href="/admin">Back to all orders</a></p>'));
    const back = (msg) => go(`/admin/order/${id}?msg=${encodeURIComponent(msg)}`);
    if (post) {
      const action = ACTIONS[parts[3]];
      if (!action || !Object.hasOwn(ACTIONS, parts[3])) return send(404, layout('Not found', '<h1>Page not found</h1>'));
      try { return back(await action({ id, order, form, root, env })); } catch (e) {
        if (e.userError) return back(e.message);
        throw e;
      }
    }
    if (parts[3]) return go('/admin/order/' + id);
    const dir = join(ordersDir, 'files', id);
    if (isLettre(order)) order._replies = replyCount(root, order.id);
    if (order.wishKey) order._wishes = wishCount(root, order.id);
    return show(200, detailPage(order, {
      files: existsSync(dir) ? readdirSync(dir).filter((f) => !f.startsWith('.') && !f.endsWith('.json')) : [], mailOn: mailConfigured(env), message: url.searchParams.get('msg'),
      events: paymentEvents(id), jobs: orderJobs(id), attempts: orderAttempts(id), page: orderUrl(env, order).replace(/^https?:\/\/[^/]+/, '')
    }));
  }
  return send(404, layout('Not found', '<h1>Page not found</h1>'));
}

const say = (message) => Object.assign(new Error(message), { userError: true });
const needPaid = (o) => { if (o.cleanedAt) throw say('The wording of this order was already deleted.'); if (o.paymentStatus !== 'paid') throw say('This order is not paid. Confirm the payment first.'); };

// The buttons on an order's page. Each returns the message to show, and changes the newest version of the order.
const ACTIONS = {
  paid({ id, order, form }) {
    const provider = Object.hasOwn(PROVIDER, form.get('provider')) ? form.get('provider') : 'other';
    const amount = parseCents(form.get('amount')), due = centsOf(order), reference = (form.get('reference') || '').trim();
    if (form.get('sure') !== '1') throw say('Not confirmed: please tick that you have seen the money.');
    if (amount === null || amount <= 0) throw say('Not confirmed: please type the amount that arrived, for example ' + (due / 100).toFixed(2) + '.');
    if (['bank', 'paysera'].includes(provider) && !reference) throw say('Not confirmed: please copy the transaction number from your bank or Paysera.');
    if (amount < due && form.get('less') !== '1') throw say(`Not confirmed: ${(amount / 100).toFixed(2)} is less than the total of ${(due / 100).toFixed(2)}. Ask the customer for the rest, or tick the box to accept it.`);
    const r = confirmPayment(id, { provider, reference, amountCents: amount, currency: order.currency, by: 'admin', detail: [form.get('note'), amount !== due ? `total was ${(due / 100).toFixed(2)}` : ''].filter(Boolean).join(' · ') });
    if (r === 'extra') return 'This order was already paid. The second payment is written down: check whether to refund it.';
    if (r === 'already') return 'This payment was already confirmed. Nothing was changed.';
    return order.status === 'cancelled' ? 'Payment written down. The order is cancelled, so nothing was made.' : `Payment confirmed. ${isLettre(order) ? 'The letter is going out now.' : 'The files are being made now; this takes a minute or two.'}`;
  },
  refund({ id, form }) {
    const amount = parseCents(form.get('amount'));
    if (form.get('sure') !== '1' || amount === null) throw say('Not written down: please type the amount and tick the box.');
    return recordRefund(id, { provider: 'other', reference: form.get('reference'), amountCents: amount, by: 'admin', detail: form.get('note') }) === 'refunded'
      ? 'Written down as fully refunded. The customer can no longer download the order.' : 'Written down as partly refunded.';
  },
  files({ id, order, form }) {
    needPaid(order);
    const email = isLettre(order) || form.get('email') === '1';
    return enqueue(id, 'files', 'files', { by: 'admin', payload: { email } }).created ? 'Started. This takes a minute or two; reload the page to see it.' : 'Already being made.';
  },
  email({ id, order }) {
    needPaid(order);
    if (!isLettre(order) && order.pdfStatus !== 'completed') throw say('Make the files first.');
    return enqueue(id, 'email', 'delivery', { by: 'admin' }).created ? 'The email is on its way; reload the page to see the result.' : 'This email is already being sent.';
  },
  retry({ id, form }) {
    if (!orderJobs(id).some((j) => String(j.id) === form.get('job') && j.status === 'failed')) return 'That was already tried again.';
    const j = orderJobs(id).find((x) => String(x.id) === form.get('job'));
    if (j.kind === 'files') needPaid(getOrder(id));
    retryJob(j.id);
    return 'Trying again now; reload the page to see the result.';
  },
  dismiss({ id, form }) {
    if (!form.get('job')) { changeOrder(id, (o) => { delete o.attention; }); return 'Noted.'; }
    const j = orderJobs(id).find((x) => String(x.id) === form.get('job'));
    if (!j || !dismissJob(j.id)) return 'That was already dealt with.';
    // You gave a digital order to the customer yourself: it is delivered, which also starts the clock of the privacy clean-up.
    if (j.name === 'delivery') changeOrder(id, (o) => {
      if (o.format !== 'digital' || o.paymentStatus !== 'paid' || !/^(paid|files ready|letter ready)/.test(o.status || '')) return false;
      o.status = 'delivered';
      if (!o.deliveredAt) o.deliveredAt = new Date().toISOString();
    });
    return 'Noted.';
  },
  status({ id, form }) {
    let msg = 'Saved.', mail = null;
    transaction((db) => changeOrder(id, (o) => {
      const status = statusesFor(o).includes(form.get('status')) ? form.get('status') : o.status;
      const changed = status !== o.status, tracking = (form.get('tracking') || '').trim().slice(0, 80);
      o.status = status;
      if (tracking) o.tracking = tracking;
      if (!changed) return;
      if (status === 'shipped' && !o.shippedAt) o.shippedAt = new Date().toISOString();
      if (/^(delivered|completed)$/.test(status) && !o.receivedAt) o.receivedAt = new Date().toISOString();
      if (status === 'cancelled') {
        db.prepare("UPDATE jobs SET status = 'cancelled', finished_at = ? WHERE order_id = ? AND status = 'queued'").run(new Date().toISOString(), id);
        if (o.paymentStatus === 'paid') { addAttention(o, 'Cancelled after it was paid: send the money back, then write it down under "Refund".'); msg += ' This order was paid: please refund the customer.'; }
      }
      if (form.get('notify') && ['printing', 'shipped', 'cancelled'].includes(status)) mail = 'status-' + status;
    }));
    if (mail) { enqueue(id, 'email', mail, { by: 'admin' }); msg += ' The customer is being emailed.'; }
    return msg;
  },
  keep({ id, order, form }) {
    if (order.cleanedAt) return 'Already deleted.';
    if (isLettre(order)) return 'Digital letters cannot be kept for a reprint.';
    const keep = form.get('keep') === '1';
    changeOrder(id, (o) => { o.keepForReprint = keep; });
    return keep ? 'Kept for a reprint.' : 'Saved. It will be deleted on time.';
  },
  forget({ id, order, form, root }) {
    if (order.cleanedAt) return 'Already deleted.';
    if (form.get('sure') !== '1' || /^(paid|ready|printing)/.test(order.status || '')) return 'Nothing was deleted.';
    try {
      cleanOrder(root, id);
      const b = cleanBackups(root);
      return 'Deleted for good.' + (b.problems.length ? ' But not from every backup: ' + b.problems.join('; ') : '');
    } catch (e) { return 'Could not delete everything: ' + e.message; }
  },
  letter({ id, order, form }) {
    if (!isLettre(order) || order.cleanedAt) return 'This order has no letter to change.';
    changeOrder(id, (o) => {
      for (const [k, , n] of LETTER_FIELDS) if (form.has(k)) o[k] = String(form.get(k)).replace(/\r/g, '').slice(0, n);
      const d = form.get('design');
      if (DESIGNS.includes(d)) { o.pieceIds = ['l_' + d]; o.design = d; }
    });
    return 'Wording saved. The letter shows it now.';
  }
};
