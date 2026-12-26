// The order page: fills in the chosen suite, redraws the live preview, keeps the summary up to date,
// checks the form and sends it.
(function () {
  const shop = window.SHOP || {};
  const C = window.CATALOG;
  const P = window.PRICES;
  const q = new URLSearchParams(location.search);
  const $ = (id) => document.getElementById(id);


  const form = $('orderForm');
  const suiteSel = $('suite');
  const colourSel = $('colour');
  const piecesBox = $('pieces');
  const qtyInput = $('qty');
  const lives = document.querySelectorAll('[data-live]');
  const previewTabs = document.querySelectorAll('[data-preview-tab]');
  let previewPiece = 'invitation';
  const attire = window.AttireArt ? window.AttireArt.picker(document.querySelector('[data-attire-picker]')) : null;
  const attireBox = document.querySelector('[data-attire-fields]');
  // arriving from the Palette Studio: its colours, party size and suit
  if (attire && q.get('attireColours')) { document.getElementById('attireColours').value = q.get('attireColours').split(',').filter((x) => window.AttireArt.colourOf(x)).slice(0, 6).join(','); attire.sync(); }
  if (q.get('attireCode') && window.AttireArt.CODES[q.get('attireCode')]) document.getElementById('attireCode').value = q.get('attireCode');
  if (q.has('maids')) document.getElementById('maidsCount').value = q.get('maids');
  if (q.has('men')) document.getElementById('menCount').value = q.get('men');
  if (q.get('groomSuit')) document.getElementById('groomSuit').value = q.get('groomSuit');
  // The one dress code preview serves every suite.
  const forSuite = (l, suite) => l.dataset.suite === suite || (l.dataset.suite === 'any' && C[suite].pieces[l.dataset.piece]);

  if (q.get('cancelled')) {
    const note = document.createElement('p');
    note.className = 'form-error';
    note.setAttribute('role', 'status');
    note.textContent = 'Your payment was cancelled, so the order was not placed. You can check your details and try again.';
    document.querySelector('.order-head').appendChild(note);
  }
  if (q.get('suite') === 'lettre') { location.replace('digital-letters.html#order'); return; }
  const startSuite = C[q.get('suite')] && !C[q.get('suite')].digitalOnly ? q.get('suite') : 'champagne';
  const startPieces = q.get('pieces') ? q.get('pieces').split(',') : null;
  Object.entries(C).filter(([, s]) => !s.digitalOnly).forEach(([id, s]) => suiteSel.add(new Option(s.name, id, false, id === startSuite)));

  function fillSuite(keepColour, keepPieces) {
    const s = C[suiteSel.value];
    colourSel.innerHTML = '';
    Object.entries(s.colours).forEach(([id, name]) => colourSel.add(new Option(name, id, false, id === keepColour)));
    piecesBox.innerHTML = '';
    Object.entries(s.pieces).forEach(([id, name], i) => {
      const locked = false;
      const on = keepPieces ? keepPieces.includes(id) : s.cards ? i === 0 : !P.perGuest(id);
      const label = document.createElement('label');
      label.className = 'check';
      label.innerHTML = `<input type="checkbox" name="piece" value="${id}" ${on ? 'checked' : ''} ${locked ? 'disabled' : ''}> <span>${name}</span><span class="check-price"></span>`;
      piecesBox.appendChild(label);
    });
  }
  fillSuite(q.get('colour'), startPieces);

  const minQty = P.minQty;
  qtyInput.min = minQty;
  qtyInput.value = Math.max(minQty, parseInt(q.get('qty'), 10) || minQty);
  document.querySelectorAll('[data-min-qty]').forEach((el) => { el.textContent = minQty; });
  const guestsInput = $('guests');
  const guestsField = document.querySelector('[data-guests-field]');
  guestsInput.value = Math.max(10, parseInt(q.get('guests'), 10) || parseInt(qtyInput.value, 10) * 2);
  const guestCount = () => Math.max(10, Math.min(3000, parseInt(guestsInput.value, 10) || 10));
  // Country list: where we ship, plus any country for digital files.
  const countrySel = $('country');
  function fillCountries() {
    const keep = countrySel.value;
    const digital = form.elements.format.value === 'digital';
    countrySel.length = 1;
    (P.shipping.countries || []).slice().sort((a, b) => a.localeCompare(b)).forEach((c) => countrySel.add(new Option(c, c, false, c === keep)));
    if (digital) countrySel.add(new Option('Another country', 'Other', false, keep === 'Other'));
    const hint = document.querySelector('[data-ship-hint]');
    if (hint) hint.textContent = digital ? 'Digital files can be ordered from anywhere.' : `We ship printed orders to these countries. Delivery takes ${P.shipping.deliveryDays || '3 to 7'} working days.`;
  }
  fillCountries();
  form.querySelectorAll('input[name="format"]').forEach((r) => r.addEventListener('change', fillCountries));
  const chosenPieces = () => [...piecesBox.querySelectorAll('input:checked:not(:disabled)')].map((i) => i.value);
  const isDigital = () => form.elements.format.value === 'digital';
  if (q.get('format') === 'digital') form.querySelector('input[name="format"][value="digital"]').checked = true;
  fillCountries();

  // Live preview.
  // Customer photo (MANAM): made smaller in the browser, then shown in the preview.
  let photoData = '';
  const photoField = document.querySelector('[data-photo-field]');
  const photoInput = $('photoInput');
  const photoPos = $('photoPos');
  const hasPhoto = () => Boolean(C[suiteSel.value] && C[suiteSel.value].photo);
  function shrink(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 1800, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This photo could not be opened. Please try a JPG or PNG.')); };
      img.src = url;
    });
  }
  photoInput.addEventListener('change', async () => {
    const file = photoInput.files && photoInput.files[0];
    if (!file) return;
    const label = document.querySelector('[data-photo-label]');
    try {
      label.textContent = 'Adding your photo…';
      photoData = await shrink(file);
      label.textContent = '✓ ' + file.name + ' · choose another';
      document.querySelector('[data-photo-pos]').hidden = false;
      photoField.classList.remove('invalid');
      previewPiece = 'invitation';
      drawPreview();
    } catch (ex) {
      photoData = '';
      label.textContent = ex.message;
    }
  });
  photoPos.addEventListener('input', () => drawPreview());

  function drawPreview() {
    const suite = suiteSel.value;
    const answers = Object.fromEntries(new FormData(form).entries());
    if (photoField) photoField.hidden = !hasPhoto();
    answers.photo = hasPhoto() ? photoData : '';
    answers.photoPos = `center ${photoPos.value}%`;
    const available = new Set([...lives].filter((l) => forSuite(l, suite)).map((l) => l.dataset.piece));
    if (!available.has(previewPiece)) previewPiece = available.has('invitation') ? 'invitation' : chosenPieces().find((id) => available.has(id)) || [...available][0];
    const qtyLabel = document.querySelector('label[for="qty"]');
    if (qtyLabel) qtyLabel.textContent = C[suite].cards ? 'Number of cards' : 'Number of invitations';
    previewTabs.forEach((t) => {
      t.hidden = !available.has(t.dataset.previewTab);
      t.setAttribute('aria-selected', String(t.dataset.previewTab === previewPiece));
    });
    lives.forEach((l) => {
      const show = Boolean(forSuite(l, suite)) && l.dataset.piece === previewPiece;
      l.hidden = !show;
      if (show) window.Preview.draw(l, answers, window.designProps(suite, colourSel.value, l.dataset.piece));
    });
  }
  previewTabs.forEach((t) => t.addEventListener('click', () => { previewPiece = t.dataset.previewTab; drawPreview(); }));

  // Larger view.
  const big = $('bigPreview');
  $('zoomBtn').addEventListener('click', () => {
    const shown = [...lives].find((l) => !l.hidden);
    if (!shown) return;
    const scale = parseFloat(shown.dataset.scale);
    const inner = shown.querySelector('.art-inner');
    const w = parseFloat(inner.style.width), h = parseFloat(inner.style.height);
    const fit = Math.min((window.innerWidth - 48) / w, (window.innerHeight - 140) / h, 1.4);
    $('bigPreviewInner').innerHTML = `<div class="art" style="width:${w * fit}px;height:${h * fit}px"><div class="art-inner" style="width:${w}px;height:${h}px;transform:scale(${fit})">${inner.innerHTML}</div></div>`;
    big.showModal();
  });
  $('closeBig').addEventListener('click', () => big.close());
  big.addEventListener('click', (e) => { if (e.target === big) big.close(); });

  function summary() {
    const s = C[suiteSel.value];
    const digital = isDigital();
    const prices = P.pieces(suiteSel.value);
    const qty = Math.max(minQty, parseInt(qtyInput.value, 10) || minQty);
    document.querySelectorAll('.only-print').forEach((el) => { el.hidden = digital; });
    piecesBox.querySelectorAll('.check').forEach((l) => {
      const input = l.querySelector('input');
      const printOnly = !P.hasDigital(input.value);
      if (digital && printOnly) { if (!input.disabled) input.dataset.was = input.checked ? '1' : ''; input.checked = false; input.disabled = true; l.classList.add('unavailable'); }
      else if (input.disabled) { input.disabled = false; input.checked = input.dataset.was === '1'; l.classList.remove('unavailable'); }
      const p = digital ? P.digital(input.value, suiteSel.value) : prices[input.value] || 0;
      l.querySelector('.check-price').textContent = digital && printOnly ? 'print only' : p ? P.money(p) : '';
    });
    $('sumName').textContent = s.name;
    $('sumColour').textContent = s.colours[colourSel.value] + (digital ? ' · digital files' : '');
    const picked = chosenPieces();
    // the colour picker serves both the dress code card and the portrait (for the portrait, only the colours)
    const portraitOnly = picked.includes('portrait') && !picked.includes('attire');
    if (attireBox) {
      attireBox.hidden = !picked.includes('attire') && !picked.includes('portrait');
      attireBox.querySelector('.field-label').textContent = portraitOnly ? 'Your colours' : 'Your dress code card';
      const code = attireBox.querySelector('#attireCode'), extra = attireBox.querySelector('#attireAvoid');
      if (code) code.closest('.field').hidden = portraitOnly;
      if (extra) extra.closest('.row2').hidden = portraitOnly;
    }
    // a portrait alone needs no ceremony venue and no number of invitations
    const onlyExtras = picked.length > 0 && picked.every((id) => P.perGuest(id));
    form.elements.ceremony.required = !picked.includes('portrait') || picked.some((id) => !P.perGuest(id) && id !== 'portrait');
    qtyInput.closest('.field').hidden = onlyExtras;
    // Wedding-day pieces: show only the fields they need.
    const need = { partyList: ['portrait'], groomSuit: ['portrait'], guestList: ['place', 'seating', 'tablenumbers'], tableCount: ['tablenumbers'], menu: ['menu'], addresses: ['envelope'], noteList: ['note', 'notehand'], noteMessage: ['note', 'notehand'], wishCount: ['wishcards'] };
    document.querySelector('[data-hand-hint]').hidden = !picked.includes('notehand');
    const anyDay = Object.values(need).flat().some((id) => picked.includes(id));
    document.querySelector('[data-day-fields]').hidden = digital ? !picked.some((id) => ['menu', 'place', 'tablenumbers', 'seating', 'note', 'wishcards', 'wishsign', 'wishdividers'].includes(id)) : !anyDay;
    for (const [k, ids] of Object.entries(need)) document.querySelector(`[data-day="${k}"]`).hidden = !ids.some((id) => picked.includes(id));
    const G = window.Guests, fv = Object.fromEntries(new FormData(form).entries());
    const gl = G.list(fv.guestList), tb = G.tables(gl);
    document.querySelector('[data-guest-hint]').textContent = gl.length ? `${gl.length} ${gl.length === 1 ? 'guest' : 'guests'}${tb.length ? ` on ${tb.length} ${tb.length === 1 ? 'table' : 'tables'}` : ', no tables yet'}.${tb.length > 12 ? ' The printed seating chart shows twelve tables; we will lay out larger plans by hand.' : ''}` : 'For place cards and the seating chart. You can paste it straight from a spreadsheet (name, then table).';
    const nn = G.notes(fv.noteList).length;
    document.querySelector('[data-note-hint]').textContent = nn ? `${nn} ${nn === 1 ? 'note' : 'notes'}.` : 'Anyone without their own words gets your message below.';
    const ad = G.addresses(fv.addresses).length;
    document.querySelector('[data-address-hint]').textContent = ad ? `${ad} ${ad === 1 ? 'envelope' : 'envelopes'}.` : 'Names first, then the address. Or paste rows from a spreadsheet, one guest per row.';
    if (digital) {
      const dt = P.digitalTotal(picked, suiteSel.value);
      const lines = picked.map((id) => [s.pieces[id], P.money(P.digital(id, suiteSel.value))]);
      if (P.sale) lines.push([P.sale.label, `−${P.sale.percentOff}%`]);
      if (dt.setOff) lines.push([`Set of ${picked.length} designs`, `−${dt.setOff}%`]);
      const off = window.PROMO ? window.PROMO.percentOff : 0;
      if (off) lines.push([window.PROMO.label, `−${off}%`]);
      const total = Math.round(dt.total * (1 - off / 100) * 100) / 100;
      $('sumLines').innerHTML = lines.map(([a, b]) => `<li><span>${a}</span><span>${b}</span></li>`).join('');
      $('sumTotal').textContent = picked.length ? P.money(total) : '—';
      $('sumNote').textContent = 'You receive a print-ready PDF and a phone version of each design by email. Print as many as you like.';
      guestsField.hidden = true;
      return { qty: 1, total };
    }
    // Suite pieces are per invitation; welcome cards are per guest.
    const suiteIds = picked.filter((id) => !P.perGuest(id));
    const welcomeIds = picked.filter((id) => P.perGuest(id));
    const byGuest = welcomeIds.some((id) => P.unit(id) === 'guests');
    guestsField.hidden = !byGuest;
    const guests = guestCount();
    const regular = suiteIds.reduce((sum, id) => sum + (prices[id] || 0), 0);
    const ex = P.extras(welcomeIds, suiteSel.value, { ...window.Guests.counts(Object.fromEntries(new FormData(form).entries())), guests }, s.pieces);
    const welcomeEach = ex.total;
    const tier = suiteIds.length ? P.tierFor(qty) : null;
    const each = P.afterSale(regular) * (1 - (tier ? tier.percentOff : 0) / 100);
    const lines = suiteIds.map((id) => [s.pieces[id], P.money(prices[id] || 0)]);
    if (suiteIds.length) lines.push([`${qty} ${s.cards ? 'cards' : 'suites'} × ${P.money(each)}`, P.money(each * qty)]);
    lines.push(...ex.lines);
    if (P.sale) lines.push([P.sale.label, `−${P.sale.percentOff}%`]);
    if (tier) lines.push([`Volume saving (${tier.from}+)`, `−${tier.percentOff}%`]);
    const country = countrySel.value;
    const ship = P.shippingFor(country);
    lines.push([country ? `Shipping to ${country} · ${P.shipping.deliveryDays || '3 to 7'} working days` : `Shipping · ${P.shippingText()}`, ship ? P.money(ship) : 'free']);
    const off = window.PROMO ? window.PROMO.percentOff : 0;
    if (off) lines.splice(lines.length - 1, 0, [window.PROMO.label, `−${off}% (not on shipping)`]);
    const total = Math.round((((suiteIds.length ? each * qty : 0) + ex.total) * (1 - off / 100) + (regular || ex.total ? ship : 0)) * 100) / 100;
    const next = P.nextTier(qty);
    $('sumLines').innerHTML = lines.map(([a, b]) => `<li><span>${a}</span><span>${b}</span></li>`).join('');
    $('sumTotal').textContent = total ? P.money(total) : '[YOUR PRICE]';
    $('sumNote').textContent = ex.missing.length ? ex.missing.join(' · ') : (next ? `Add ${next.from - qty} more ${s.cards ? 'cards' : 'invitations'} to save ${next.percentOff}%.` : 'You have the best volume price.');
    return { qty, total, guests: byGuest ? guests : 0, missing: ex.missing };
  }

  const refresh = () => { summary(); drawPreview(); };
  addEventListener('promo-change', () => summary());
  suiteSel.addEventListener('change', () => { fillSuite(null, null); refresh(); });
  colourSel.addEventListener('change', refresh);
  piecesBox.addEventListener('change', (e) => {
    // Keep at least one piece chosen.
    if (!chosenPieces().length && e.target.type === 'checkbox') e.target.checked = true;
    // Save the dates: show the design just chosen.
    if (C[suiteSel.value].cards && e.target.checked) { previewPiece = e.target.value; drawPreview(); }
    // The dress code card: show it as soon as it is chosen.
    if (['attire', 'menu', 'place', 'tablenumbers', 'seating', 'envelope', 'note', 'notehand', 'wishcards', 'wishsign', 'wishdividers', 'portrait'].includes(e.target.value) && e.target.checked) { previewPiece = e.target.value === 'notehand' ? 'note' : e.target.value; drawPreview(); }
    summary();
  });
  form.querySelectorAll('input[name="format"]').forEach((r) => r.addEventListener('change', summary));
  qtyInput.addEventListener('change', () => { qtyInput.value = Math.max(minQty, parseInt(qtyInput.value, 10) || minQty); summary(); });
  guestsInput.addEventListener('change', () => { guestsInput.value = guestCount(); summary(); });
  countrySel.addEventListener('change', summary);
  let t;
  form.addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(drawPreview, 120); if (['guestList', 'tableCount', 'addresses', 'noteList', 'wishCount', 'partyList'].includes(e.target.name)) summary(); });
  // Notes: start from the guest list (names only).
  document.querySelector('[data-copy-guests]').addEventListener('click', () => {
    const names = window.Guests.list(form.elements.guestList.value).map((g) => g.name);
    if (!names.length) { form.elements.guestList.closest('.field').hidden = false; form.elements.guestList.focus(); return; }
    form.elements.noteList.value = names.join('\n'); form.elements.noteList.dispatchEvent(new Event('input', { bubbles: true }));
  });
  refresh();

  // Bring back what the customer typed if they return from a cancelled payment.
  const DRAFT = 'mv-order-draft';
  try {
    const saved = JSON.parse(sessionStorage.getItem(DRAFT) || 'null');
    if (saved && q.get('cancelled')) {
      for (const [k, v] of Object.entries(saved)) { const el = form.elements[k]; if (el && el.type !== 'checkbox' && (el.tagName !== 'SELECT' || k === 'attireCode')) el.value = v; }
      if (attire) attire.sync();
      drawPreview();
    }
  } catch (e) { /* storage not available */ }
  // Names typed on the home page start the form off.
  try {
    const names = JSON.parse(localStorage.getItem('mv-names') || 'null');
    if (names && !q.get('cancelled')) {
      let any = false;
      for (const k of ['name1', 'name2', 'weddingDate']) { const el = form.elements[k]; if (el && !el.value && names[k]) { el.value = names[k]; any = true; } }
      if (any) drawPreview();
    }
  } catch (e) { /* storage not available */ }

  // Checking and sending.
  function check() {
    let first = null;
    form.querySelectorAll('[required]').forEach((el) => {
      if (el.closest('[hidden]')) { el.closest('.field, .consent').classList.remove('invalid'); return; }
      const bad = el.type === 'checkbox' ? !el.checked : !el.value.trim() || !el.checkValidity();
      el.closest('.field, .consent').classList.toggle('invalid', bad);
      el.setAttribute('aria-invalid', String(bad));
      if (bad && !first) first = el;
    });
    return first;
  }
  form.addEventListener('input', (e) => {
    const f = e.target.closest('.invalid');
    if (f && e.target.checkValidity() && (e.target.type !== 'checkbox' || e.target.checked)) { f.classList.remove('invalid'); e.target.setAttribute('aria-invalid', 'false'); }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('formError');
    const first = check();
    if (!first && hasPhoto() && chosenPieces().includes('invitation') && !photoData) {
      photoField.classList.add('invalid');
      err.textContent = 'Please add your photo. It goes in the arch of your MANAM invitation.';
      err.hidden = false;
      photoField.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    // Nothing of our sample text may end up on a paid card.
    if (!first) {
      const answers = Object.fromEntries(new FormData(form).entries());
      const need = new Set();
      for (const id of chosenPieces()) {
        const live = [...lives].find((l) => l.dataset.piece === id && forSuite(l, suiteSel.value));
        if (live) window.Preview.asks(live.dataset.live, live.querySelector('template').innerHTML, answers).forEach((f) => need.add(f));
      }
      if (need.size) {
        const els = [...need].map((f) => form.elements[f === 'town' ? 'ceremony' : f]).filter((el) => el && !el.closest('[hidden]'));
        els.forEach((el) => el.closest('.field').classList.add('invalid'));
        err.textContent = window.Preview.askText([...need]);
        err.hidden = false;
        if (els[0]) els[0].focus();
        return;
      }
    }
    if (first) {
      err.textContent = 'Please fill in the highlighted fields.';
      err.hidden = false;
      first.focus();
      return;
    }
    const priced = summary();
    if (!isDigital() && priced.missing && priced.missing.length) {
      err.textContent = priced.missing.join(' · ') + '.';
      err.hidden = false;
      document.querySelector('[data-day-fields]').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    err.hidden = true;
    const { qty, total, guests } = priced;
    const data = Object.fromEntries(new FormData(form).entries());
    delete data.suite; delete data.colour; delete data.qty; delete data.piece; delete data.photoPos; delete data.guests;
    const order = {
      ...data,
      format: isDigital() ? 'digital' : 'print',
      photo: hasPhoto() ? photoData : undefined,
      photoPos: hasPhoto() ? `center ${photoPos.value}%` : undefined,
      suiteId: suiteSel.value,
      colourId: colourSel.value,
      pieceIds: chosenPieces(),
      suite: C[suiteSel.value].name,
      colourway: C[suiteSel.value].colours[colourSel.value],
      pieces: chosenPieces().map((id) => C[suiteSel.value].pieces[id]),
      quantity: qty,
      guests: guests || undefined,
      estimatedTotal: total ? P.money(total) : null,
      promoCode: window.PROMO ? window.PROMO.code : undefined,
      approvedPreview: true,
      submittedAt: new Date().toISOString()
    };
    try { sessionStorage.setItem(DRAFT, JSON.stringify(data)); } catch (e2) { /* storage not available */ }
    const btn = $('submitBtn');
    btn.disabled = true;
    btn.textContent = 'SENDING…';
    try {
      const res = await fetch(shop.orderEndpoint || '/api/order', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ ...order, requestKey: window.orderKey(order) }) });
      if (!res.ok) {
        const bad = await res.json().catch(() => ({}));
        throw Object.assign(new Error('refused'), { reason: bad.error });
      }
      const out = await res.json().catch(() => ({}));
      const orderLink = window.keepOrderLink(out);
      if (out.payUrl) {
        btn.textContent = 'OPENING SECURE PAYMENT…';
        location.href = out.payUrl;
        return;
      }
      $('orderId').textContent = out.id || '—';
      $('thanksEmail').textContent = order.email;
      if (out.noEmail) $('thanksConfirm').textContent = `Please write this number down. We have your email address as ${order.email}.`;
      // While online payment is off, the server says how payment will happen.
      if (out.note) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = out.note; $('thanks').insertBefore(p, $('thanks').querySelector('a.btn')); }
      window.showBankPayment($('payBox'), out.bank);
      if (orderLink) $('payBox').after(orderLink);
      document.querySelector('.order-layout').hidden = true;
      const th = $('thanks');
      th.hidden = false;
      th.focus();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (ex) {
      err.textContent = ex.reason ? 'Your order could not be sent: ' + ex.reason : 'Your order could not be sent. Please check your connection and try again, or email us directly.';
      err.hidden = false;
      btn.disabled = false;
      btn.innerHTML = 'APPROVE &amp; ORDER';
    }
  });
})();
