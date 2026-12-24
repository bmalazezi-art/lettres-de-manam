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
