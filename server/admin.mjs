// Your private admin page: /admin
// Protected by the password in .env (ADMIN_PASSWORD). Shows every order, the customer's wording,
// the shipping address, the files, and lets you mark orders as printing / shipped.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { timingSafeEqual } from 'node:crypto';
import { clientIp } from './net.mjs';
import { deliverOrder } from './deliver.mjs';
import { openDb, listOrders, getOrder, saveOrder, backupDb } from './db.mjs';
import { cleanupPlan, cleanOrder, cleanBackups, dueAt } from './cleanup.mjs';
import { wishCount } from './wishes.mjs';
import { sendMail, mailConfigured } from './mailer.mjs';
import { isLettre, replyCount } from './lettre.mjs';
import { statsSummary } from './stats.mjs';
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

const STATUSES = ['awaiting payment', 'awaiting bank transfer', 'paid', 'ready to print', 'printing', 'shipped', 'delivered', 'completed', 'cancelled'];

// After 10 wrong passwords in 15 minutes, that address has to wait.
const failures = new Map();
const WINDOW = 15 * 60e3;
const recentFails = (ip) => (failures.get(ip) || []).filter((t) => Date.now() - t < WINDOW);
const lockedOut = (ip) => recentFails(ip).length >= 10;
function failedLogin(ip) {
  const list = recentFails(ip);
  list.push(Date.now());
  failures.set(ip, list);
  if (failures.size > 5000) for (const [k] of failures) { if (!recentFails(k).length) failures.delete(k); }
  if (list.length === 10) console.error(`Admin: 10 wrong passwords from ${ip}. Locked for 15 minutes.`);
}

function authorised(req, env) {
  const pass = env.ADMIN_PASSWORD || '';
  if (!pass) return false;
  const h = req.headers.authorization || '';
  if (!h.startsWith('Basic ')) return false;
  const given = Buffer.from(h.slice(6), 'base64').toString('utf8').split(':').slice(1).join(':');
  const a = Buffer.from(given), b = Buffer.from(pass);
  return a.length === b.length && timingSafeEqual(a, b);
}


const tone = (s = '') => (/cancel|check|fail/i.test(s) ? 'bad' : /awaiting|pending|received/i.test(s) ? 'wait' : /shipped|delivered|completed/i.test(s) ? 'done' : 'todo');

function layout(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${esc(title)} · Admin · Lettres de Manam</title>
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
.empty{padding:40px;text-align:center;color:var(--soft);background:#FBF8F3;border:1px solid var(--line)}
</style></head><body><header><b>LETTRES DE MANAM</b><nav><a href="/admin">All orders</a> · <a href="/" target="_blank" rel="noopener">View shop</a></nav></header><main>${body}</main></body></html>`;
}

const day = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

function listPage(orders, filter, plan) {
  const paid = orders.filter((o) => /^paid|ready|printing|shipped|delivered|completed/.test(o.status || ''));
  const month = new Date().toISOString().slice(0, 7);
  const thisMonth = paid.filter((o) => String(o.paidAt || o.submittedAt || '').startsWith(month));
  const todo = orders.filter((o) => /^paid|ready to print|printing/.test(o.status || ''));
  const sum = (list) => list.reduce((s, o) => s + (Number(o.amountToPay) || 0), 0);
  const shown = filter === 'todo' ? todo : filter === 'paid' ? paid : filter === 'unpaid' ? orders.filter((o) => tone(o.status) === 'wait') : orders;
  const f = (key, label) => `<a href="/admin${key ? '?show=' + key : ''}" class="${(filter || '') === key ? 'on' : ''}">${label}</a>`;
  const rows = shown.map((o) => `<tr>
    <td><a href="/admin/order/${esc(o.id)}"><b>${esc(o.id)}</b></a><br><span class="note">${when(o.submittedAt)}</span></td>
    <td><span class="pill ${tone(o.status)}">${esc(o.status)}</span></td>
    <td>${esc(o.fullName)}<br><span class="note">${esc(o.email)}</span></td>
    <td>${esc(o.suite)}<br><span class="note">${esc(o.colourway)}</span></td>
    <td>${o.format === 'digital' ? 'Digital' : 'Printed × ' + esc(o.quantity)}</td>
    <td>${esc(o.country || '—')}</td>
    <td>${money(o.amountToPay, o.currency)}</td></tr>`).join('');
  return layout('Orders', `<h1>Orders</h1>
  <div class="cards">
    <div class="card"><span>TO DO NOW</span><b>${todo.length}</b></div>
    <div class="card"><span>PAID ORDERS</span><b>${paid.length}</b></div>
    <div class="card"><span>EARNED THIS MONTH</span><b>${money(sum(thisMonth))}</b></div>
    <div class="card"><span>EARNED IN TOTAL</span><b>${money(sum(paid))}</b></div>
  </div>
  <div style="display:flex;flex-wrap:wrap;gap:10px;margin:-6px 0 18px"><a href="/admin/stats" style="text-decoration:none"><button class="line" type="button">VISITORS</button></a><a href="/admin/subscribers" style="text-decoration:none"><button class="line" type="button">EMAIL SIGN-UPS</button></a><a href="/admin/export.csv" style="text-decoration:none"><button class="line" type="button">EXPORT TO EXCEL</button></a><form method="post" action="/admin/backup" style="margin:0"><button class="line" type="submit">BACK UP NOW</button></form></div>
  ${plan.due.length || plan.soon.length ? `<div class="card" style="margin-bottom:18px"><span>PERSONAL DETAILS DELETED SOON</span>
    <p class="note" style="margin:6px 0">Their wording, guest lists and files are deleted by themselves on these dates, as the privacy policy promises. Open a printed or digital order to keep it for a reprint.</p>
    ${[...plan.due, ...plan.soon].map(({ order, due }) => `<div><a href="/admin/order/${esc(order.id)}">${esc(order.id)}</a> · ${esc(order.fullName || '')} · ${due <= Date.now() ? 'today' : day(due)}</div>`).join('')}</div>` : ''}
  <div class="filters">${f('', 'All')}${f('todo', 'To do')}${f('paid', 'Paid')}${f('unpaid', 'Not paid yet')}</div>
  ${shown.length ? `<div class="table"><table><thead><tr><th>ORDER</th><th>STATUS</th><th>CUSTOMER</th><th>SUITE</th><th>FORMAT</th><th>COUNTRY</th><th>TOTAL</th></tr></thead><tbody>${rows}</tbody></table></div>`
    : '<div class="empty">No orders here yet. New orders appear here as soon as a customer orders.</div>'}`);
}

function letterSection(o) {
  const r = o._replies || { n: 0, g: 0 };
  return `<h2>Digital letter</h2>
  ${o.lettreKey ? `<dl><dt>Guests' link</dt><dd><a href="/lettre.html?id=${esc(o.id)}" target="_blank" rel="noopener">/lettre.html?id=${esc(o.id)}</a></dd>
    <dt>Couple's replies page</dt><dd><a href="/lettre-replies.html?id=${esc(o.id)}&k=${esc(o.lettreKey)}" target="_blank" rel="noopener">open (private)</a></dd>
    <dt>Replies</dt><dd>${r.n || 0} replies · ${r.g || 0} guests coming</dd>
    <dt>Thank-you photos</dt><dd>${(o.lettrePhotos || []).length} (the couple adds them on their replies page)</dd></dl>`
    : '<p class="note">Not active yet. It goes live by itself when the order is paid, or press the button below.</p>'}
  <form method="post" action="/admin/order/${esc(o.id)}/files" style="margin:12px 0 18px"><button class="line" type="submit">${o.lettreKey ? 'Email the couple their links again' : 'Activate the letter and email the couple'}</button></form>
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

function detailPage(o, files, mailOn, message) {
  const row = (label, value) => (value ? `<dt>${label}</dt><dd>${esc(value)}</dd>` : '');
  const opts = STATUSES.map((s) => `<option ${o.status === s ? 'selected' : ''}>${s}</option>`).join('');
  return layout(o.id, `<p><a href="/admin">← All orders</a></p>
  <h1>${esc(o.id)} <span class="pill ${tone(o.status)}" style="font-size:18px;vertical-align:middle">${esc(o.status)}</span></h1>
  ${message ? `<p class="note">${esc(message)}</p>` : ''}
  <div class="grid2">
    <div><h2>Order</h2><dl>
      ${row('Suite', o.suite)}${row('Colourway', o.colourway)}${row('Format', o.format === 'digital' ? 'Digital files' : 'Printed & posted')}
      ${row('Pieces', (o.pieces || []).join(', '))}${o.format !== 'digital' ? row('Quantity', String(o.quantity)) : ''}${o.printCounts ? row('Also printing', o.printCounts.join(' · ')) : o.guests ? row('Welcome cards', o.guests + ' (one per guest)') : ''}
      ${row('Total paid', money(o.amountToPay, o.currency))}${o.shippingCost ? row('Of which shipping', money(o.shippingCost, o.currency)) : ''}
      ${row('Ordered', when(o.submittedAt))}${row('Paid', o.paidAt ? when(o.paidAt) : '')}${row('Needed by', o.needBy)}
      ${o.paysera ? row('Paysera', `status ${o.paysera.status}${o.paysera.test === '1' ? ' (TEST)' : ''}`) : ''}
    </dl></div>
    <div><h2>Customer</h2><dl>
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
  ${isLettre(o) || o.cleanedAt ? '' : `<h2>Files</h2>
  ${files.length ? `<ul class="files">${files.map((f) => `<li><a href="/admin/files/${esc(o.id)}/${encodeURIComponent(f)}" target="_blank" rel="noopener">${esc(f)}</a></li>`).join('')}</ul>` : '<p class="note">No files yet. They are made automatically when the order is paid.</p>'}
  <form method="post" action="/admin/order/${esc(o.id)}/files" style="margin-top:12px"><button class="line" type="submit">${files.length ? 'Make the files again' : 'Make the files now'}${o.format === 'digital' && mailOn ? ' and email them' : ''}</button></form>`}
  ${/awaiting|received \(payments/.test(o.status || '') ? `<h2>Payment</h2>
  <p>Check your bank for <b>${esc(o.currency === 'EUR' ? '€' : (o.currency || '') + ' ')}${Number(o.amountToPay || 0).toFixed(2)}</b> with the reference <b>${esc(o.id)}</b>.</p>
  <form method="post" action="/admin/order/${esc(o.id)}/paid" onsubmit="return confirm('Mark ${esc(o.id)} as paid? ${o.format === 'digital' ? 'The customer will receive their order by email.' : 'You will receive the print files.'}')"><button type="submit">TRANSFER RECEIVED</button></form>` : ''}
  <h2>Update</h2>
  <form class="inline" method="post" action="/admin/order/${esc(o.id)}/status">
    <label>Status<select name="status">${opts}</select></label>
    <label>Tracking number (when shipped)<input name="tracking" value="${esc(o.tracking || '')}" placeholder="e.g. 00340434…"></label>
    <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="notify" value="1" checked style="min-width:0"> Email the customer${mailOn ? '' : ' (email not set up yet)'}</label>
    <button type="submit">SAVE</button>
  </form>
  ${o.wishKey ? `<h2>Wish Library</h2><dl><dt>For guests</dt><dd><a href="/wishes.html?id=${esc(o.id)}" target="_blank" rel="noopener">/wishes.html?id=${esc(o.id)}</a></dd><dt>The couple's library</dt><dd><a href="/wishes.html?id=${esc(o.id)}&k=${esc(o.wishKey)}" target="_blank" rel="noopener">open (private)</a></dd><dt>Wishes</dt><dd>${o._wishes || 0}, open until ${esc(o.wishUntil || '')}</dd></dl>` : ''}
  ${privacySection(o)}`);
}

// Returns true when it handled the request.
export function handleAdmin(req, res, { env, root }) {
  const url = new URL(req.url, 'http://x');
  if (!url.pathname.startsWith('/admin')) return false;
  const ordersDir = join(root, 'orders');
  openDb(root);
  const send = (code, html, headers = {}) => { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...headers }); res.end(html); };

  if (!env.ADMIN_PASSWORD) {
    send(503, layout('Locked', '<h1>Admin is locked</h1><p>Add a line <code>ADMIN_PASSWORD=your-own-password</code> to the <code>.env</code> file, then restart the site.</p>'));
    return true;
  }
  const ip = clientIp(req);
  if (lockedOut(ip)) {
    send(429, layout('Wait', '<h1>Too many tries</h1><p>Wait 15 minutes, then try again.</p>'), { 'Retry-After': '900' });
    return true;
  }
  if (!authorised(req, env)) {
    // Only wrong passwords count, not the first visit that makes the browser ask.
    if (req.headers.authorization) failedLogin(ip);
    send(401, layout('Sign in', '<h1>Sign in needed</h1><p>Use any username and your admin password.</p>'), { 'WWW-Authenticate': 'Basic realm="Lettres de Manam admin", charset="UTF-8"' });
    return true;
  }
  // Forms must come from this site.
  if (req.method === 'POST') {
    const origin = req.headers.origin;
    let sameSite = true;
    if (origin) { try { sameSite = new URL(origin).host === req.headers.host; } catch { sameSite = false; } }
    if (!sameSite) { send(403, layout('Refused', '<h1>Refused</h1>')); return true; }
  }

  const parts = url.pathname.split('/').filter(Boolean); // ['admin', 'order', id, action]
  if (parts.length === 1) {
    const note = url.searchParams.get('msg');
    send(200, listPage(listOrders(), url.searchParams.get('show') || '', cleanupPlan(root)).replace('<h1>Orders</h1>', '<h1>Orders</h1>' + (note ? `<p class="note">${esc(note)}</p>` : '')));
    return true;
  }
  if (parts[1] === 'stats') {
    const days = [7, 30, 90, 365].includes(Number(url.searchParams.get('days'))) ? Number(url.searchParams.get('days')) : 30;
    const st = statsSummary(root, days);
    const paid = listOrders().filter((o) => String(o.status || '').startsWith('paid') && String(o.paidAt || o.submittedAt || '') >= st.from);
    const max = Math.max(1, ...st.perDay.map((r) => r.visitors));
    const bars = st.perDay.map((r) => `<div title="${esc(r.day)}: ${r.visitors}" style="flex:1;min-width:3px;background:var(--bordeaux);opacity:.8;height:${Math.max(2, Math.round((r.visitors / max) * 120))}px"></div>`).join('');
    const table = (rows, a, b, label) => `<table style="min-width:0"><tr><th>${label}</th><th style="text-align:right">${b === 'views' ? 'Page views' : 'Visits'}</th></tr>${rows.map((r) => `<tr><td>${esc(r[a])}</td><td style="text-align:right">${r[b]}</td></tr>`).join('') || '<tr><td colspan="2" class="note">Nothing yet.</td></tr>'}</table>`;
    send(200, layout('Visitors', `<p><a href="/admin">← Orders</a></p><h1>Visitors</h1>
      <p>${[7, 30, 90, 365].map((d) => d === days ? `<b>${d} days</b>` : `<a href="/admin/stats?days=${d}">${d} days</a>`).join(' · ')}</p>
      <p style="font-size:22px"><b>${st.visitors}</b> visitors · <b>${st.views}</b> page views · <b>${paid.length}</b> paid orders${st.visitors ? ` · ${(paid.length / st.visitors * 100).toFixed(1)}% of visitors ordered` : ''} · ${st.visitors ? Math.round(st.mobile / st.visitors * 100) : 0}% on a phone</p>
      <div style="display:flex;align-items:flex-end;gap:2px;height:124px;border-bottom:1px solid var(--line);margin:10px 0 28px">${bars}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:28px">
      <div><h2>Where they came from</h2>${table(st.sources, 'source', 'visits', 'Source')}<p class="note">Add <code>?utm_source=tiktok</code> (or instagram, pinterest) to the link in your bio to see each one exactly.</p></div>
      <div><h2>Pages they opened</h2>${table(st.pages, 'path', 'views', 'Page')}</div></div>
      <p class="note">Counted on your own server, without cookies and without saving anyone's IP address.</p>`));
    return true;
  }
  if (parts[1] === 'subscribers' || parts[1] === 'subscribers.csv') {
    const list = listSubscribers(root);
    if (parts[1] === 'subscribers.csv') {
      const rows = [['Email', 'Joined', 'From page', 'Unsubscribed'], ...list.map((r) => [r.email, r.created_at.slice(0, 10), r.source || '', r.unsubscribed_at ? r.unsubscribed_at.slice(0, 10) : ''])];
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="email-signups.csv"', 'Cache-Control': 'no-store' });
      res.end('\ufeff' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n'));
      return true;
    }
    const active = list.filter((r) => !r.unsubscribed_at);
    send(200, layout('Email sign-ups', `<p><a href="/admin">← Orders</a></p><h1>Email sign-ups</h1>
      <p><b>${active.length}</b> people want your emails${list.length > active.length ? ` (${list.length - active.length} unsubscribed)` : ''}. <a href="/admin/subscribers.csv">Download the list</a> to import it into your email tool.</p>
      <table><tr><th>Email</th><th>Joined</th><th>From page</th><th></th></tr>${list.map((r) => `<tr><td>${esc(r.email)}</td><td>${esc(r.created_at.slice(0, 10))}</td><td>${esc(r.source || '')}</td><td>${r.unsubscribed_at ? 'unsubscribed' : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="note">No sign-ups yet.</td></tr>'}</table>
      <p class="note">Only write to people on this list who have not unsubscribed. An email tool such as Brevo or Mailchimp adds an unsubscribe link to every email for you.</p>`));
    return true;
  }
  if (parts[1] === 'export.csv') {
    // Opens in Excel / Numbers / Google Sheets. Semicolons + BOM so Excel in Europe reads it correctly.
    const cols = [['Order', 'id'], ['Date', 'submittedAt'], ['Status', 'status'], ['Format', 'format'], ['Suite', 'suite'], ['Colourway', 'colourway'],
      ['Pieces', (o) => (o.pieces || []).join(', ')], ['Quantity', 'quantity'], ['Welcome cards', (o) => o.guests || ''], ['Total', 'amountToPay'], ['Shipping', 'shippingCost'], ['Currency', 'currency'],
      ['Customer', 'fullName'], ['Email', 'email'], ['Phone', 'phone'], ['Address', 'address'], ['Country', 'country'], ['Tracking', 'tracking'],
      ['Partner 1', 'name1'], ['Partner 2', 'name2'], ['Wedding date', 'weddingDate'], ['Ceremony', 'ceremony'], ['Reception', 'reception'], ['Needed by', 'needBy'], ['Notes', 'notes']];
    const cell = (v) => { const s = String(v ?? '').replace(/\r?\n/g, ' / '); return /[";]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const lines = [cols.map((c) => c[0]).join(';')].concat(listOrders().map((o) => cols.map(([, k]) => cell(typeof k === 'function' ? k(o) : o[k])).join(';')));
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="lettres-de-manam-orders-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' });
    res.end('\ufeff' + lines.join('\r\n'));
    return true;
  }
  if (parts[1] === 'backup' && req.method === 'POST') {
    const file = backupDb();
    res.writeHead(303, { Location: '/admin?msg=' + encodeURIComponent('Backup saved: data/backups/' + file.split('/').pop()) });
    res.end();
    return true;
  }

  if (parts[1] === 'photo' && parts[2]) {
    const o = getOrder(safeId(parts[2]));
    const file = o && o.photoFile ? join(ordersDir, basename(dirname(o.photoFile)), basename(o.photoFile)) : '';
    if (!file || !existsSync(file)) { send(404, layout('Not found', '<h1>No photo</h1>')); return true; }
    res.writeHead(200, { 'Content-Type': file.endsWith('.png') ? 'image/png' : file.endsWith('.webp') ? 'image/webp' : 'image/jpeg', 'Cache-Control': 'no-store' });
    res.end(readFileSync(file));
    return true;
  }
  if (parts[1] === 'files' && parts[2] && parts[3]) {
    const file = join(ordersDir, 'files', safeId(parts[2]), basename(decodeURIComponent(parts[3])));
    if (!existsSync(file)) { send(404, layout('Not found', '<h1>File not found</h1>')); return true; }
    const type = file.endsWith('.pdf') ? 'application/pdf' : file.endsWith('.png') ? 'image/png' : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(readFileSync(file));
    return true;
  }

  if (parts[1] === 'order' && parts[2]) {
    const id = safeId(parts[2]);
    const order = getOrder(id);
    if (!order) { send(404, layout('Not found', '<h1>Order not found</h1><p><a href="/admin">Back to all orders</a></p>')); return true; }
    const filesDir = join(ordersDir, 'files', id);
    const fileList = () => (existsSync(filesDir) ? readdirSync(filesDir).filter((f) => !f.endsWith('.json')) : []);
    const back = (msg) => { res.writeHead(303, { Location: `/admin/order/${id}?msg=${encodeURIComponent(msg)}` }); res.end(); };

    if (req.method === 'POST' && parts[3] === 'status') {
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > 10000) req.destroy(); });
      req.on('end', async () => {
        const f = new URLSearchParams(body);
        const status = STATUSES.includes(f.get('status')) ? f.get('status') : order.status;
        const tracking = (f.get('tracking') || '').trim().slice(0, 80);
        const changed = status !== order.status;
        order.status = status;
        if (tracking) order.tracking = tracking;
        if (status === 'shipped' && !order.shippedAt) order.shippedAt = new Date().toISOString();
        // Paid by hand (bank transfer, cash…) while online payment is off.
        if (status === 'paid' && !order.paidAt) { order.paidAt = new Date().toISOString(); order.paidBy = 'marked paid in admin'; }
        if (changed && /^(delivered|completed)$/.test(status) && !order.receivedAt) order.receivedAt = new Date().toISOString();
        saveOrder(order);
        let msg = 'Saved.';
        if (changed && f.get('notify') && ['printing', 'shipped', 'cancelled'].includes(status)) {
          const lines = {
            printing: 'your invitations are now being printed and finished by hand.',
            shipped: `your invitations are on their way.${order.tracking ? ' Tracking number: ' + order.tracking : ''} Delivery usually takes 3 to 7 working days.`,
            cancelled: 'your order has been cancelled. If you did not expect this, please reply to this email.'
          };
          const r = await sendMail(env, { to: order.email, subject: `Your Lettres de Manam order ${order.id}`, text: `Dear ${order.fullName || 'friend'},\n\nGood news: ${lines[status]}\n\nOrder number: ${order.id}\n\nWith love,\nLettres de Manam` })
            .catch((e) => ({ sent: false, reason: e.message }));
          msg += r.sent ? ' The customer was emailed.' : ' Customer not emailed: ' + r.reason + '.';
        }
        back(msg);
      });
      return true;
    }
    if (req.method === 'POST' && parts[3] === 'paid') {
      // A bank transfer arrived: mark the order paid and send it out, the same as a card payment.
      if (String(order.status || '').startsWith('paid')) { back('Already marked as paid.'); return true; }
      order.status = 'paid'; order.paidAt = new Date().toISOString(); order.paidBy = 'bank transfer';
      saveOrder(order);
      if (order.deliveredAt || order.cleanedAt) { back('Marked as paid.'); return true; }
      deliverOrder(root, env, id).then((r) => back('Marked as paid. ' + r.status)).catch((e) => back('Marked as paid, but sending failed: ' + e.message));
      return true;
    }
    if (req.method === 'POST' && (parts[3] === 'keep' || parts[3] === 'forget')) {
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > 2000) req.destroy(); });
      req.on('end', () => {
        const f = new URLSearchParams(body);
        if (order.cleanedAt) return back('Already deleted.');
        if (parts[3] === 'keep') {
          if (isLettre(order)) return back('Digital letters cannot be kept for a reprint.');
          order.keepForReprint = f.get('keep') === '1';
          saveOrder(order);
          return back(order.keepForReprint ? 'Kept for a reprint.' : 'Saved. It will be deleted on time.');
        }
        if (f.get('sure') !== '1' || /^(paid|ready|printing)/.test(order.status || '')) return back('Nothing was deleted.');
        try {
          cleanOrder(root, id);
          const b = cleanBackups(root);
          back('Deleted for good.' + (b.problems.length ? ' But not from every backup: ' + b.problems.join('; ') : ''));
        } catch (e) { back('Could not delete everything: ' + e.message); }
      });
      return true;
    }
    if (req.method === 'POST' && parts[3] === 'letter' && isLettre(order) && !order.cleanedAt) {
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > 20000) req.destroy(); });
      req.on('end', () => {
        const f = new URLSearchParams(body);
        for (const [k, , n] of LETTER_FIELDS) if (f.has(k)) order[k] = String(f.get(k)).replace(/\r/g, '').slice(0, n);
        const d = f.get('design');
        if (['bordeaux', 'olive', 'avion', 'riviera', 'post', 'postbordeaux', 'gazette'].includes(d)) { order.pieceIds = ['l_' + d]; order.design = d; }
        saveOrder(order);
        back('Wording saved. The letter shows it now.');
      });
      return true;
    }
    if (req.method === 'POST' && parts[3] === 'files') {
      deliverOrder(root, env, id).then((r) => back('Files made. ' + r.status)).catch((e) => back('Could not make the files: ' + e.message));
      return true;
    }
    if (isLettre(order)) order._replies = replyCount(root, order.id);
    if (order.wishKey) order._wishes = wishCount(root, order.id);
    send(200, detailPage(order, fileList(), mailConfigured(env), url.searchParams.get('msg')));
    return true;
  }
  send(404, layout('Not found', '<h1>Page not found</h1>'));
  return true;
}
