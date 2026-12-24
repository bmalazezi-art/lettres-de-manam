// Shows each suite's starting price on the home page.
(function () {
  const P = window.PRICES;
  if (!P) return;
  document.querySelectorAll('[data-price-letter]').forEach((el) => {
    const n = P.digital('l_bordeaux', 'lettre');
    if (n) el.textContent = `${P.money(P.afterSale(n))} · ALL YOUR GUESTS`;
  });
  document.querySelectorAll('[data-price-suite]').forEach((el) => {
    if (P.isCards(el.dataset.priceSuite)) {
      const c = P.cheapest(el.dataset.priceSuite);
      if (c) el.textContent = `FROM ${P.money(P.afterSale(c))} PER CARD`;
      return;
    }
    const full = P.fullSuite(el.dataset.priceSuite);
    if (!full) return;
    const best = P.tiers.length ? P.tiers[P.tiers.length - 1].percentOff : 0;
    const lowest = P.afterSale(full) * (1 - best / 100);
    if (P.sale) {
      el.innerHTML = `<s style="opacity:0.6">${P.money(full)}</s> ${P.money(P.afterSale(full))} PER SUITE`;
    } else {
      el.textContent = `FROM ${P.money(lowest)} PER SUITE`;
    }
  });
})();

// "See every suite with your names": what the couple types redraws every invitation on the page,
// and is remembered so the order pages start with it filled in.
(function () {
  const form = document.getElementById('names');
  if (!form || !window.Preview) return;
  const KEY = 'mv-names';
  const cards = [...document.querySelectorAll('.grid-suites .art.live')];
  const read = () => ({ name1: form.name1.value.trim(), name2: form.name2.value.trim(), weddingDate: form.weddingDate.value, language: 'English' });
  function draw(animate) {
    const f = read();
    cards.forEach((el) => {
      try { window.Preview.draw(el, f); } catch (e) { return; }
      if (animate) { el.classList.remove('redraw'); void el.offsetWidth; el.classList.add('redraw'); }
    });
  }
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) { for (const k of ['name1', 'name2', 'weddingDate']) if (saved[k]) form[k].value = saved[k]; draw(false); }
  } catch (e) { /* storage not available */ }
  let t;
  form.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      draw(true);
      try { const f = read(); localStorage.setItem(KEY, JSON.stringify({ name1: f.name1, name2: f.name2, weddingDate: f.weddingDate })); } catch (e) { /* ignore */ }
    }, 220);
  });
  const jump = document.querySelector('[data-names-jump]');
  if (jump) jump.addEventListener('click', (e) => {
    e.preventDefault();
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => { form.name1.focus({ preventScroll: true }); form.classList.remove('glow'); void form.offsetWidth; form.classList.add('glow'); }, 600);
  });

  // Kind words from couples (shop-config.js → reviews). Hidden until there is at least one.
  const reviews = ((window.SHOP && window.SHOP.reviews) || []).filter((r) => r && r.quote && r.names);
  const box = document.querySelector('[data-reviews]');
  if (box && reviews.length) {
    const esc = (v) => String(v || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    box.innerHTML = reviews.slice(0, 6).map((r) => `<figure class="review"><blockquote>“${esc(r.quote)}”</blockquote><figcaption><b>${esc(r.names)}</b>${r.place ? ` · ${esc(r.place)}` : ''}${r.suite ? `<span>${esc(r.suite)}</span>` : ''}</figcaption></figure>`).join('');
    box.closest('section').hidden = false;
  }
})();
