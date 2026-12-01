// Interactive parts of a suite page: piece viewer, colourway, printed or digital,
// choosing pieces, discounts and the total.
(function () {
  const P = window.PRICES;
  const page = document.querySelector('[data-suite]');
  if (!page || !P) return;
  const suite = page.dataset.suite;
  const prices = P.pieces(suite);
  const minQty = P.minQty;

  let view = 'suite';
  let colour = page.dataset.defaultColour;
  let qty = minQty;
  let format = 'print';

  const stage = page.querySelectorAll('[data-view]');
  const tabs = page.querySelectorAll('[data-tab]');
  const swatches = page.querySelectorAll('[data-colour-pick]');
  const colourName = page.querySelector('[data-colour-name]');
  const boxes = [...page.querySelectorAll('[data-piece]')];
  const qtyInput = page.querySelector('#qtyInput');
  const totalEl = page.querySelector('[data-total]');
  const fromEl = page.querySelector('[data-from]');
  const orderRow = page.querySelector('.order-row');
  const fieldset = page.querySelector('.info fieldset');

  // Printed or digital choice, above the pieces.
  const formatBox = document.createElement('div');
  formatBox.className = 'format';
  formatBox.setAttribute('role', 'radiogroup');
  formatBox.setAttribute('aria-label', 'Format');
  formatBox.innerHTML = `
    <p class="label-caps">FORMAT</p>
    <div class="format-options">
      <label><input type="radio" name="format" value="print" checked><span><b>Printed &amp; posted</b><i>On heavy paper, finished by hand, sent to your door</i></span></label>
      <label><input type="radio" name="format" value="digital"><span><b>Digital files</b><i>Print-ready PDF and a phone version for WhatsApp &amp; email</i></span></label>
    </div>`;
  fieldset.before(formatBox);

  // Price notes and discounts under the quantity row.
  const panel = document.createElement('div');
  panel.className = 'savings';
  orderRow.after(panel);
  const digitalNote = document.createElement('p');
  digitalNote.className = 'hint digital-note';
  digitalNote.textContent = 'One price per design, however many guests. Wax seals, ribbons and pearls only come with printed suites.';
  fieldset.after(digitalNote);

  function showStage() {
    stage.forEach((el) => {
      const matchView = el.dataset.view === view;
      const matchColour = !el.dataset.colour || el.dataset.colour === colour;
      el.hidden = !(matchView && matchColour);
    });
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === view)));
    swatches.forEach((s) => s.setAttribute('aria-pressed', String(s.dataset.colourPick === colour)));
    const active = page.querySelector(`[data-colour-pick="${colour}"]`);
    if (active && colourName) colourName.textContent = active.getAttribute('aria-label');
  }

  // Order buttons carry the customer's choices to the order page.
  const startBtn = page.querySelector('a.btn-dark[href^="#personalise"], a.btn-dark[href^="order.html"]');
  const designLinks = document.querySelectorAll('a[data-design-link]');
  const picked = () => boxes.filter((b) => b.checked && !b.disabled).map((b) => b.dataset.piece);
  function updateLinks() {
    const href = `order.html?suite=${suite}&colour=${colour}&format=${format}&qty=${qty}&pieces=${picked().join(',')}`;
    if (startBtn) startBtn.href = href;
    designLinks.forEach((a) => { a.href = href; });
  }

  const priceOf = (id) => (format === 'digital' ? P.digital(id, suite) : prices[id] || 0);

  function update() {
    const digital = format === 'digital';
    // Pieces that only exist in print are switched off for digital orders.
    boxes.forEach((b) => {
      const printOnly = !P.hasDigital(b.dataset.piece);
      const row = b.closest('.piece');
      if (digital && printOnly) { b.dataset.wasChecked = b.checked ? '1' : ''; b.checked = false; b.disabled = true; row.classList.add('unavailable'); }
      else if (b.disabled) { b.disabled = false; b.checked = b.dataset.wasChecked === '1'; row.classList.remove('unavailable'); }
      const label = page.querySelector(`[data-price-for="${b.dataset.piece}"]`);
      const p = priceOf(b.dataset.piece);
      if (label) label.textContent = digital && printOnly ? 'print only' : p > 0 ? P.money(p) + (digital ? '' : ' each') : '[price] each';
    });
    orderRow.querySelector('.stepper').closest('div').hidden = digital;
    digitalNote.hidden = !digital;
    updateLinks();

    const chosen = picked().map(priceOf);
    const allPriced = chosen.length > 0 && chosen.every((p) => p > 0);
    const regular = chosen.reduce((s, p) => s + p, 0);

    // Headline price.
    if (digital) {
      const inv = P.digital('invitation', suite);
      fromEl.textContent = inv ? `Digital files from ${P.money(P.afterSale(inv))}` : 'Digital files: [YOUR PRICE]';
    } else {
      const full = P.fullSuite(suite);
      if (!full) fromEl.textContent = 'From [YOUR PRICE] per suite';
      else if (P.sale) fromEl.innerHTML = `<s class="was">${P.money(full)}</s> <span class="now">${P.money(P.afterSale(full))}</span> per suite <span class="sale-tag">${P.sale.label} · −${P.sale.percentOff}%${P.saleEnds() ? ' until ' + P.saleEnds() : ''}</span>`;
      else fromEl.textContent = P.money(full) + ' per full suite';
    }

    if (!chosen.length) {
      totalEl.textContent = 'Choose a piece';
      panel.innerHTML = '';
      return;
    }
    if (!allPriced) {
      totalEl.textContent = 'Prices coming soon';
      panel.innerHTML = '';
      return;
    }
    if (digital) {
      const dt = P.digitalTotal(picked(), suite);
      totalEl.innerHTML = dt.total < dt.regular - 0.005 ? `<s class="was">${P.money(dt.regular)}</s> ${P.money(dt.total)}` : P.money(dt.total);
      const set = P.digitalSet;
      const lines = [`<p class="per">${chosen.length} design${chosen.length > 1 ? 's' : ''}, yours to print as many times as you like.${dt.setOff ? ` <b>Set discount −${dt.setOff}%</b>` : ''}</p>`];
      if (set && !dt.setOff) lines.push(`<p class="nudge">Choose ${set.from - chosen.length} more design${set.from - chosen.length > 1 ? 's' : ''} and save ${set.percentOff}% on the set.</p>`);
      panel.innerHTML = lines.join('');
      return;
    }

    const tier = P.tierFor(qty);
    const each = P.afterSale(regular) * (1 - (tier ? tier.percentOff : 0) / 100);
    const total = each * qty;
    const saved = regular * qty - total;
    totalEl.innerHTML = saved > 0.005 ? `<s class="was">${P.money(regular * qty)}</s> ${P.money(total)}` : P.money(total);
    const lines = [`<p class="per">Plus ${P.money(Number(P.shipping.price) || 0)} shipping per order, added at checkout.</p>`, `<p class="per">${P.money(each)} per guest × ${qty}${saved > 0.005 ? ` · <b>you save ${P.money(saved)}</b>` : ''}</p>`];
    const next = P.nextTier(qty);
    if (next) lines.push(`<p class="nudge">Add ${next.from - qty} more and each drops to ${P.money(P.afterSale(regular) * (1 - next.percentOff / 100))} (−${next.percentOff}%).</p>`);
    if (P.tiers.length) {
      lines.push('<ul class="tiers">' + P.tiers.map((t) => {
        const on = tier && tier.from === t.from;
        return `<li class="${on ? 'on' : ''}"><span>${t.from}+</span><b>−${t.percentOff}%</b><span>${P.money(P.afterSale(regular) * (1 - t.percentOff / 100))}</span></li>`;
      }).join('') + '</ul>');
    }
    panel.innerHTML = lines.join('');
  }

  tabs.forEach((t) => t.addEventListener('click', () => { view = t.dataset.tab; showStage(); }));
  swatches.forEach((s) => s.addEventListener('click', () => { colour = s.dataset.colourPick; showStage(); updateLinks(); }));
  boxes.forEach((b) => b.addEventListener('change', update));
  formatBox.addEventListener('change', (e) => { format = e.target.value; update(); });
  const setQty = (n) => { qty = Math.max(minQty, n); qtyInput.value = qty; update(); };
  page.querySelector('[data-qty="dec"]').addEventListener('click', () => setQty(qty - 5));
  page.querySelector('[data-qty="inc"]').addEventListener('click', () => setQty(qty + 5));
  qtyInput.addEventListener('change', () => { const n = parseInt(qtyInput.value, 10); setQty(Number.isFinite(n) ? n : minQty); });

  qtyInput.min = minQty;
  page.querySelectorAll('[data-min-qty]').forEach((el) => { el.textContent = minQty; });
  showStage();
  setQty(minQty);
})();
