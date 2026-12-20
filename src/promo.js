// The welcome-code box next to the total (order page and Digital Letters).
// The server checks the code; this only shows the saving. Pages listen for "promo-change".
(function () {
  window.PROMO = null;
  document.querySelectorAll('[data-promo]').forEach((box) => {
    box.innerHTML = `<details class="promo"><summary>Have a welcome code?</summary><div class="promo-row"><input type="text" aria-label="Welcome code" placeholder="Your code" autocomplete="off" spellcheck="false"><button type="button" class="btn btn-line">APPLY</button></div><p class="promo-msg" role="status"></p></details>`;
    const input = box.querySelector('input'), btn = box.querySelector('button'), msg = box.querySelector('.promo-msg');
    const apply = async () => {
      const code = input.value.trim();
      if (!code) { window.PROMO = null; msg.textContent = ''; dispatchEvent(new Event('promo-change')); return; }
      btn.disabled = true; msg.textContent = 'Checking…';
      const email = (document.getElementById('email') || {}).value || '';
      try {
        const r = await (await fetch(`/api/code?c=${encodeURIComponent(code)}&email=${encodeURIComponent(email)}`)).json();
        window.PROMO = r.ok ? r : null;
        msg.textContent = r.ok ? `${r.label}: ${r.percentOff}% off is applied.` : r.error;
        msg.classList.toggle('bad', !r.ok);
      } catch (e) { msg.textContent = 'Could not check the code. Please try again.'; }
      btn.disabled = false;
      dispatchEvent(new Event('promo-change'));
    };
    btn.addEventListener('click', apply);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
    // a code saved from the sign-up box fills itself in
    try { const saved = localStorage.getItem('lm-welcome-code'); if (saved) { input.value = saved; box.querySelector('details').open = true; apply(); } } catch (e) { /* ignore */ }
  });
})();
