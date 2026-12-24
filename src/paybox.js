// After ordering: how to pay by bank transfer (only when the shop's bank details are filled in).
window.showBankPayment = function (box, bank) {
  if (!box || !bank) return;
  const esc = (v) => String(v || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const amount = (bank.currency === 'EUR' ? '€' : bank.currency + ' ') + Number(bank.amount).toFixed(2);
  const row = (label, value, copy) => `<div class="pay-row"><span>${label}</span><b>${esc(value)}</b>${copy ? `<button type="button" class="pay-copy" data-copy="${esc(value)}">COPY</button>` : ''}</div>`;
  box.innerHTML = `<p class="eyebrow" style="font-size:12px">TO CONFIRM YOUR ORDER</p>
    <h3>Please pay by bank transfer</h3>
    ${row('Amount', amount, false)}${row('Account holder', bank.accountHolder, true)}${row('IBAN', bank.iban, true)}
    ${bank.bic ? row('BIC / SWIFT', bank.bic, true) : ''}${bank.bankName ? row('Bank', bank.bankName, false) : ''}${row('Reference', bank.reference, true)}
    <p class="muted">Please write your order number as the reference. Kindly pay within ${bank.payWithinDays} days; we begin as soon as your payment arrives. These details are also in your email.</p>`;
  box.hidden = false;
  box.querySelectorAll('.pay-copy').forEach((b) => b.addEventListener('click', async () => {
    try { const label = b.closest('.pay-row').querySelector('span').textContent; await navigator.clipboard.writeText(label === 'IBAN' ? b.dataset.copy.replace(/\s+/g, '') : b.dataset.copy); b.textContent = 'COPIED'; setTimeout(() => { b.textContent = 'COPY'; }, 1500); } catch (e) { /* ignore */ }
  }));
};

// Every order gets a random key of its own. Sending the very same order again (a double click, a lost
// connection, a reload) repeats the key, so the shop saves it once. A changed order gets a new key.
window.orderKey = function (order) {
  const text = JSON.stringify({ ...order, submittedAt: undefined });
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  const sig = h + '.' + text.length;
  try { const old = JSON.parse(sessionStorage.getItem('lm-order-key') || 'null'); if (old && old.sig === sig) return old.key; } catch (e) { /* storage not available */ }
  const last = window.orderKey.last;
  if (last && last.sig === sig) return last.key;
  const key = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('');
  window.orderKey.last = { sig, key };
  try { sessionStorage.setItem('lm-order-key', JSON.stringify({ sig, key })); } catch (e) { /* storage not available */ }
  return key;
};

// The customer's private page for this order. Kept for the thank-you page after paying online, too.
window.keepOrderLink = function (out) {
  // Ordered and nothing left to pay online: ordering the same again later is a new order.
  if (out && out.ok && !out.payUrl) { window.orderKey.last = null; try { sessionStorage.removeItem('lm-order-key'); } catch (e) { /* storage not available */ } }
  if (!out || !/^\/my\/[\w-]{43}$/.test(out.orderUrl || '')) return null;
  try { sessionStorage.setItem('lm-order-link', JSON.stringify({ id: out.id, url: out.orderUrl })); } catch (e) { /* storage not available */ }
  const p = document.createElement('p');
  const a = document.createElement('a');
  a.href = out.orderUrl; a.textContent = 'See your order';
  p.className = 'muted';
  p.append(a, ' at any time. This link is private: please keep it to yourself.');
  return p;
};
