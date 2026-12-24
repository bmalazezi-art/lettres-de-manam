// "Join us" box: email sign-up with the welcome code. Put <div data-signup data-source="home"></div> on a page.
(function () {
  const offer = (window.SHOP && window.SHOP.welcomeOffer) || {};
  const gift = offer.active && offer.percentOff ? `${offer.percentOff}% off your first order` : '';
  document.querySelectorAll('[data-signup]').forEach((box) => {
    box.innerHTML = `<form class="signup" novalidate>
      <p class="script signup-t">Bienvenue</p>
      <p class="signup-p">${gift ? `Join us and receive <b>${gift}</b>, plus` : 'Join us for'} new suites and wedding planning ideas. Never more than twice a month.</p>
      <div class="signup-row"><input type="email" name="email" autocomplete="email" placeholder="Your email address" aria-label="Your email address" required><button class="btn btn-dark" type="submit">JOIN</button></div>
      <label class="signup-c"><input type="checkbox" name="consent"> Yes, send me emails from Lettres de Manam. I can unsubscribe at any time. <a href="privacy.html" target="_blank">Privacy</a></label>
      <p class="signup-m" role="status"></p></form>`;
    const f = box.querySelector('form'), m = box.querySelector('.signup-m');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = f.email.value.trim();
      if (!/^\S+@\S+\.\S{2,}$/.test(email)) { m.textContent = 'Please check your email address.'; return; }
      if (!f.consent.checked) { m.textContent = 'Please tick the box so we may email you.'; return; }
      const b = f.querySelector('button'); b.disabled = true; m.textContent = '';
      try {
        const r = await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, consent: true, source: box.dataset.source || location.pathname }) });
        const out = await r.json();
        if (!out.ok) throw new Error(out.error || 'Please try again.');
        if (out.code) try { localStorage.setItem('lm-welcome-code', out.code); } catch (e2) { /* ignore */ }
        f.innerHTML = `<p class="script signup-t">Merci</p><p class="signup-p">${out.code ? `Your welcome code is <b class="signup-code">${out.code}</b>. It is ${out.percentOff}% off your first order and is already saved for your checkout.` : 'You are on our list.'}${out.emailed ? ' We have also sent it to your email.' : ''}</p>`;
      } catch (x) { m.textContent = x.message; b.disabled = false; }
    });
  });
})();
