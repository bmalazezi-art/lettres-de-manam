// Digital Letters page: live phone preview while the couple types, price, and the order.
(function () {
  const shop = window.SHOP || {};
  const C = window.CATALOG;
  const P = window.PRICES;
  const $ = (id) => document.getElementById(id);
  const form = $('letterForm');
  const frame = $('livePreview');
  const DRAFT = 'lettre-draft';

  const price = (design) => Math.round(P.afterSale(P.digital('l_' + design, 'lettre')) * (1 - (window.PROMO ? window.PROMO.percentOff : 0) / 100) * 100) / 100;
  addEventListener('promo-change', () => { $('letterTotal').textContent = priceText(design()); });
  const priceText = (d) => (price(d) ? P.money(price(d)) : 'Price coming soon');
  document.querySelectorAll('[data-letter-price]').forEach((el) => { if (price('bordeaux')) el.textContent = `${P.money(price('bordeaux'))} · one price, as many guests as you like`; });

  const countrySel = $('country');
  ((shop.shipping && shop.shipping.countries) || []).forEach((c) => countrySel.add(new Option(c, c)));

  const attire = window.AttireArt ? window.AttireArt.picker(document.querySelector('[data-attire-picker]')) : null;
  // put back what they typed before (for example after coming back from payment)
  try { const saved = JSON.parse(sessionStorage.getItem(DRAFT) || 'null'); if (saved) for (const [k, v] of Object.entries(saved)) { const el = form.elements[k]; if (el && k !== 'consent') { if (el instanceof RadioNodeList) el.value = v; else el.value = v; } } } catch (e) { /* ignore */ }
  if (attire) attire.sync();

  try { const names = JSON.parse(localStorage.getItem('mv-names') || 'null'); if (names) for (const k of ['name1', 'name2', 'weddingDate']) { const el = form.elements[k]; if (el && !el.value && names[k]) el.value = names[k]; } } catch (e) { /* ignore */ }

  const fields = ['name1', 'name2', 'hosts', 'weddingDate', 'weddingTime', 'ceremony', 'town', 'venueAddress', 'rsvpBy', 'programme', 'story', 'details', 'menu', 'video', 'opensOn', 'attireCode', 'attireColours', 'attireAvoid', 'attireNote', 'guestNotes'];
  const design = () => form.elements.design.value || 'bordeaux';
  const letterData = () => {
    const v = (k) => (form.elements[k] ? form.elements[k].value : '');
    return { design: design(), w: { name1: v('name1'), name2: v('name2'), hosts: v('hosts'), date: v('weddingDate'), time: v('weddingTime'), venue: v('ceremony'), town: v('town'), address: v('venueAddress'), rsvpBy: v('rsvpBy'), programme: v('programme'), story: v('story'), details: v('details'), menu: v('menu'), video: v('video') ? 'preview' : '', opensOn: v('opensOn'), attireCode: v('attireCode'), attireColours: v('attireColours'), attireAvoid: v('attireAvoid'), attireNote: v('attireNote'), guestNotes: v('guestNotes') } };
  };

  // The preview asks for the wording when it loads; we answer with what is in the form.
  addEventListener('message', (e) => {
    if (e.origin === location.origin && e.data && e.data.lettreReady && e.source === frame.contentWindow) frame.contentWindow.postMessage({ lettre: letterData() }, location.origin);
  });
  const paperOnly = document.querySelector('[data-paper-only]');
  const showPaper = () => { if (paperOnly) paperOnly.hidden = !['post', 'postbordeaux', 'gazette'].includes(design()); };
  const load = (opened) => { showPaper(); frame.src = `lettre.html?preview${opened ? '&open' : ''}&d=${design()}&t=${Date.now()}`; };
  let timer;
  const refresh = () => {
    clearTimeout(timer); showPaper();
    timer = setTimeout(() => load(true), 450);
    $('letterTotal').textContent = priceText(design());
    $('fullBtn').href = `lettre.html?d=${design()}`;
    try { sessionStorage.setItem(DRAFT, JSON.stringify(Object.fromEntries(new FormData(form)))); } catch (e) { /* ignore */ }
  };
  form.addEventListener('input', (e) => { if (e.target.name === 'design' || fields.includes(e.target.name)) refresh(); });
  form.addEventListener('change', (e) => { if (e.target.name === 'design') refresh(); });
  $('replayBtn').addEventListener('click', () => load(false));
  load(true);
  $('letterTotal').textContent = priceText(design());
  $('fullBtn').href = `lettre.html?d=${design()}`;
  // choosing a design from the demo phones at the top
  const hash = new URLSearchParams(location.hash.replace(/^#order\??/, ''));
  if (['bordeaux', 'olive', 'avion', 'riviera', 'post', 'postbordeaux', 'gazette'].includes(hash.get('d'))) { form.elements.design.value = hash.get('d'); refresh(); }

  const err = $('formError');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    let first = null;
    form.querySelectorAll('[required]').forEach((el) => {
      const bad = el.type === 'checkbox' ? !el.checked : !el.value.trim() || (el.type === 'email' && !/^\S+@\S+\.\S+$/.test(el.value));
      (el.closest('.field') || el.closest('.consent')).classList.toggle('invalid', bad);
      if (bad && !first) first = el;
    });
    if (first) { err.textContent = 'Please fill in the highlighted fields.'; err.hidden = false; first.focus(); return; }
    err.hidden = true;
    const data = Object.fromEntries(new FormData(form).entries());
    const d = data.design; delete data.design; delete data.consent;
    const order = {
      ...data,
      format: 'digital',
      suiteId: 'lettre',
      colourId: 'own',
      pieceIds: ['l_' + d],
      suite: C.lettre.name,
      colourway: C.lettre.colours.own,
      pieces: [C.lettre.pieces['l_' + d]],
      quantity: 1,
      initials: `${(data.name1 || ' ')[0]} & ${(data.name2 || ' ')[0]}`,
      estimatedTotal: price(d) ? P.money(price(d)) : null,
      promoCode: window.PROMO ? window.PROMO.code : undefined,
      approvedPreview: true,
      submittedAt: new Date().toISOString()
    };
    const btn = $('submitBtn');
    btn.disabled = true; btn.textContent = 'SENDING…';
    try {
      const res = await fetch(shop.orderEndpoint || '/api/order', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ ...order, requestKey: window.orderKey(order) }) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || 'Status ' + res.status);
      const orderLink = window.keepOrderLink(out);
      if (out.payUrl) { btn.textContent = 'OPENING SECURE PAYMENT…'; location.href = out.payUrl; return; }
      $('orderId').textContent = out.id || '—';
      $('thanksEmail').textContent = order.email;
      // While online payment is off, the server says how payment will happen.
      if (out.note) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = out.note; const a = $('thanks').querySelector('a.btn'); a ? $('thanks').insertBefore(p, a) : $('thanks').appendChild(p); }
      window.showBankPayment($('payBox'), out.bank);
      if (orderLink) $('payBox').after(orderLink);
      document.querySelector('#order .order-layout').hidden = true;
      $('thanks').hidden = false; $('thanks').focus();
      $('order').scrollIntoView({ behavior: 'smooth' });
    } catch (ex) {
      err.textContent = 'Your order could not be sent (' + ex.message + '). Please try again, or email us directly.';
      err.hidden = false; btn.disabled = false; btn.textContent = 'ORDER MY LETTER';
    }
  });
})();
