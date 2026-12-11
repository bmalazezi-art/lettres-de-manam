// Dress code drawings: fine ink fashion sketches with a soft watercolour wash.
// Shared by the printed dress code card (scripts/make-attire-design.mjs) and the Digital Letters (lettre.js),
// so both always look the same.
(function (root) {
  // Colours couples can choose for their guests: muted, old-world tones.
  const PALETTE = [
    ['champagne', 'Champagne', '#E3D2B4'], ['ivory', 'Ivory', '#EFE7D6'], ['butter', 'Butter', '#E9D89A'],
    ['sage', 'Sage', '#A9B596'], ['olive', 'Olive', '#6E7A50'], ['emerald', 'Emerald', '#2F5D4A'],
    ['dustyblue', 'Dusty blue', '#9DB1C6'], ['navy', 'Navy', '#25304A'], ['lavender', 'Lavender', '#B5AACB'],
    ['dustyrose', 'Dusty rose', '#C9A0A0'], ['terracotta', 'Terracotta', '#B4694E'], ['bordeaux', 'Bordeaux', '#5A1E29'],
    ['taupe', 'Taupe', '#A99A82'], ['gold', 'Antique gold', '#C2A064'], ['charcoal', 'Charcoal', '#3B3C42']
  ];
  const CODES = {
    blacktie: { en: 'Black Tie', fr: 'Tenue de soirée', lineEn: 'Floor-length gowns · dinner jackets & bow ties', lineFr: 'Robes longues · smokings & nœuds papillon' },
    formal: { en: 'Formal', fr: 'Tenue habillée', lineEn: 'Long or elegant midi dresses · dark suits & ties', lineFr: 'Robes longues ou midi · costumes sombres & cravates' },
    cocktail: { en: 'Cocktail', fr: 'Tenue cocktail', lineEn: 'Cocktail & midi dresses · suits, a tie optional', lineFr: 'Robes cocktail & midi · costumes, cravate facultative' },
    garden: { en: 'Garden Party', fr: 'Tenue champêtre', lineEn: 'Light, flowing dresses · linen & open collars', lineFr: 'Robes fluides et légères · lin & cols ouverts' }
  };

  const SKIN = ['#EDD9C4', '#DDB898', '#C99A78', '#E8CDB4'];
  const HAIR = ['#4A3326', '#2B211D', '#9C7650', '#6B4430'];
  const f = (n) => Math.round(n * 10) / 10;

  // A tapered limb from a centre line (points) and widths: a soft filled shape with an ink line.
  function taper(pts, widths) {
    const sm = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let t = 0; t < 1; t += 0.2) {
        const t2 = t * t, t3 = t2 * t;
        const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
        const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
        sm.push([x, y, widths[i] + (widths[i + 1] - widths[i]) * t]);
      }
    }
    const last = pts[pts.length - 1]; sm.push([last[0], last[1], widths[widths.length - 1]]);
    const L = [], R = [];
    sm.forEach((q, i) => {
      const a = sm[Math.max(0, i - 1)], b = sm[Math.min(sm.length - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
      L.push([q[0] - dy * q[2] / 2, q[1] + dx * q[2] / 2]); R.push([q[0] + dy * q[2] / 2, q[1] - dx * q[2] / 2]);
    });
    const e = sm[sm.length - 1], r = e[2] / 2;
    return 'M' + L.map((q) => f(q[0]) + ' ' + f(q[1])).join('L') + `A${f(r)} ${f(r)} 0 0 0 ` + R.slice().reverse().map((q) => f(q[0]) + ' ' + f(q[1])).join('L') + 'Z';
  }
  const skinShape = (d, skin, ink) => `<path d="${d}" fill="${skin}" stroke="${ink}" stroke-width=".85" stroke-linejoin="round" filter="url(#line)"/>`;
  // A painted shape: a watercolour wash that bleeds a little past its ink line.
  const paint = (d, fill, ink, op = 0.96) => `<path d="${d}" fill="${fill}" fill-opacity="${op}" filter="url(#wash)"/><path d="${d}" fill="none" stroke="${ink}" stroke-width="1" stroke-linejoin="round" filter="url(#line)"/>`;
  const line = (d, ink, w = 0.8) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="round" filter="url(#line)"/>`;
  const mirror = (pts) => pts.map(([x, y]) => [-x, y]);

  function head(skin, hair, ink, style, neckW) {
    let back = '';
    if (style === 'long') back = `<path d="M0 1C-14 1-16.5 14-15.5 26C-14.5 38-19 48-15 58C-10 55-8.5 46-8 37L8 37C8.5 46 10 55 15 58C19 48 14.5 38 15.5 26C16.5 14 14 1 0 1Z" fill="${hair}" filter="url(#wash)"/>`;
    if (style === 'bun') back = `<ellipse cx="4" cy="0.5" rx="7" ry="5.6" fill="${hair}" filter="url(#wash)"/>`;
    if (style === 'bob') back = `<path d="M0 1C-14 1-16 13-15 23C-14 30-12 33-8 33L8 33C12 33 14 30 15 23C16 13 14 1 0 1Z" fill="${hair}" filter="url(#wash)"/>`;
    const neck = skinShape(`M${-neckW / 2} 26L${-neckW / 2 - 0.4} 41L${neckW / 2 + 0.4} 41L${neckW / 2} 26Z`, skin, ink);
    const cap = style === 'short' ? 'M-10.6 14C-12 2-3-1.5 2-0.5C10 0.5 12.8 7 10.8 14.5C9.5 9 4.5 6.5-2 7C-6 7.5-9 10.5-10.6 14Z' : 'M-10.8 17C-12 4-4 0 1 1C9 1 13 7 11.4 17C8.5 10 2 7.5-3 8.5C-7 9.5-9.8 13-10.8 17Z';
    return back + neck + `<path d="M0 3.6C6.2 3.6 10.2 9 10.2 16.4C10.2 24 6 30.4 0 30.4C-6 30.4-10.2 24-10.2 16.4C-10.2 9-6.2 3.6 0 3.6Z" fill="${skin}" stroke="${ink}" stroke-width=".9" filter="url(#line)"/>` + `<path d="${cap}" fill="${hair}" filter="url(#wash)"/>`;
  }
  // arm poses (left side; the right side is mirrored)
  const ARMS = {
    down: [[-14.2, 46.5], [-19, 70], [-20, 94], [-19, 116], [-18, 132]],
    hip: [[-14.2, 46.5], [-22, 68], [-28, 84], [-19, 98], [-12, 102]],
    clutch: [[-14.2, 46.5], [-19, 70], [-20, 92], [-10, 104], [-2, 108]]
  };
  const ARM_W = [6.2, 5.4, 4.6, 3.6, 3.4];
  const hand = (pt, skin, ink) => `<ellipse cx="${pt[0]}" cy="${pt[1] + 3.5}" rx="2.6" ry="4" fill="${skin}" stroke="${ink}" stroke-width=".8"/>`;

  // ───── women ─────
  function woman(o, ink) {
    const { dress, skin, hair, cut, hairStyle, left = 'down', right = 'down' } = o;
    let s = head(skin, hair, ink, hairStyle, 6);
    s += skinShape('M-4 39Q-11 40-14.5 43.5Q-17 47-14.6 52L14.6 52Q17 47 14.5 43.5Q11 40 4 39Z', skin, ink);
    const heel = (x) => `<path d="M${x - 3.5} 288Q${x} 283 ${x + 4} 287.5L${x + 4} 289L${x - 3.5} 289Z" fill="${ink}" opacity=".72"/>`;
    const legs = (y) => skinShape(taper([[-5, y], [-5.5, y + 30], [-5, 284]], [7, 5, 3]), skin, ink) + skinShape(taper([[5, y], [6, y + 30], [6.5, 284]], [7, 5, 3]), skin, ink) + heel(-5) + heel(6.5);
    const bodice = 'M-14 51Q0 55.5 14 51Q14 62 12.5 72Q10 86 9 97L-9 97Q-10 86-12.5 72Q-14 62-14.5 50Z';
    let skirt = '', folds = '';
    if (cut === 'column') { skirt = 'M-9 97C-15 110-17 124-17 140C-19 190-21 240-22 288Q-2 291 28 288C25 240 21 190 18 140C18 124 15 110 9 97Z'; folds = 'M4 150C6 200 8 240 11 286'; }
    if (cut === 'aline') { skirt = 'M-9 97C-19 140-33 210-43 287Q0 294 43 287C33 210 19 140 9 97Z'; folds = 'M-4 110C-10 170-16 230-20 289M5 110C10 170 16 230 21 289'; }
    if (cut === 'oneshoulder') { skirt = 'M-9 97C-18 140-29 210-37 287Q2 293 39 287C30 210 18 140 9 97Z'; folds = 'M0 108C-3 170-6 230-8 290'; }
    if (cut === 'midi') { skirt = 'M-9 97C-19 125-31 168-37 212Q0 220 37 212C31 168 19 125 9 97Z'; folds = 'M-2 104C-6 150-10 190-12 216M6 104C10 150 14 190 16 216'; }
    if (cut === 'slip') { skirt = 'M-9 97C-14 122-18 162-19 198Q1 204 20 198C19 162 15 122 9 97Z'; folds = 'M3 110C4 150 5 180 6 200'; }
    if (cut === 'flutter') { skirt = 'M-9 97C-21 130-33 180-39 230C-26 236-12 230 0 236C12 230 26 236 39 230C33 180 21 130 9 97Z'; folds = 'M-3 106C-8 150-12 200-14 233M6 106C10 150 14 200 16 233'; }
    if (cut === 'tiered') { skirt = 'M-9 97C-17 130-27 190-37 287Q0 293 37 287C27 190 17 130 9 97Z'; folds = 'M-16 150Q0 156 17 150M-26 215Q0 222 27 215'; }
    const legY = { midi: 212, slip: 198, flutter: 230 }[cut];
    if (legY) s += legs(legY - 1); else s += heel(-9) + heel(10);
    s += paint(skirt, dress, ink) + line(folds, ink, 0.5);
    if (cut === 'oneshoulder') s += paint('M-14.5 51Q-3 54 8 40Q13 41 15.5 45Q14 62 12.5 72Q10 86 9 97L-9 97Q-10 86-12.5 72Q-14 62-14.5 51Z', dress, ink);
    else s += paint(bodice, dress, ink);
    if (cut === 'slip' || cut === 'midi') s += line('M-11 51L-8 40.5M11 51L8 40.5', ink, 0.6);
    if (cut === 'flutter') s += paint('M-16 44C-25 47-28 57-25 64C-21 60-17 58-13 56Z', dress, ink) + paint('M16 44C25 47 28 57 25 64C21 60 17 58 13 56Z', dress, ink);
    s += line('M-9 97Q0 99.5 9 97', ink, 0.6);
    const aL = ARMS[left], aR = mirror(ARMS[right]);
    s += skinShape(taper(aL, ARM_W), skin, ink) + hand(aL[aL.length - 1], skin, ink);
    s += skinShape(taper(aR, ARM_W), skin, ink) + hand(aR[aR.length - 1], skin, ink);
    if (o.clutch) {
      const h = (right === 'clutch' ? aR : aL)[4], x = right === 'clutch' || left === 'clutch' ? h[0] - 6 : 18, y = right === 'clutch' || left === 'clutch' ? h[1] + 1 : 128;
      s += paint(`M${x} ${y}L${x + 13} ${y}Q${x + 13.5} ${y + 8} ${x + 12} ${y + 8.5}L${x + 1} ${y + 8.5}Q${x - 0.5} ${y + 8} ${x} ${y}Z`, o.clutch, ink, 0.95);
    }
    return s;
  }

  // ───── men ─────
  const SLEEVE = [[-23, 50], [-27, 72], [-28, 96], [-27, 120], [-26, 132]];
  const SLEEVE_W = [10, 9, 8.4, 7.6, 7.2];
  const POCKET_SLEEVE = [[-23, 50], [-27, 72], [-25, 92], [-19, 110], [-15, 118]];
  function man(o, ink) {
    const { suit, shirt, tie, trousers, skin, hair, cut, left = 'down' } = o;
    let s = head(skin, hair, ink, 'short', 8.5);
    s += paint('M-19.5 134C-20 180-19.5 240-18.5 286L-3.2 286L0 150L3.2 286L18.5 286C19.5 240 20 180 19.5 134Z', trousers, ink);
    s += `<path d="M-19 286.5Q-12 284-2.5 286.5L-2 290L-20 290Z M2 286.5Q12 284 19 286.5L20 290L2 290Z" fill="${ink}" opacity=".8"/>`;
    const sleeveL = left === 'pocket' ? POCKET_SLEEVE : SLEEVE, sleeveR = mirror(SLEEVE);
    if (cut === 'shirt') {
      s += paint('M-7 40Q-16 42-23 47Q-25 52-23 60L-20 100L-19.5 137L19.5 137L20 100L23 60Q25 52 23 47Q16 42 7 40Z', shirt, ink);
      s += skinShape('M-5.5 40L0 54L5.5 40Z', skin, ink) + line('M-7 40L-2.5 51M7 40L2.5 51M0 54L0 135', ink, 0.55);
      s += line('M-19.5 136Q0 138 19.5 136', ink, 0.7);
      const half = (pts) => pts.slice(0, 3);
      s += paint(taper(half(SLEEVE), [10, 9, 8.2]), shirt, ink) + paint(taper(half(mirror(SLEEVE)), [10, 9, 8.2]), shirt, ink);
      s += skinShape(taper([[-28, 94], [-27.5, 114], [-26.5, 132]], [5.2, 4.4, 3.6]), skin, ink) + hand([-26.5, 132], skin, ink);
      s += skinShape(taper([[28, 94], [27.5, 114], [26.5, 132]], [5.2, 4.4, 3.6]), skin, ink) + hand([26.5, 132], skin, ink);
      return s;
    }
    // jacket: sloping shoulders, a shaped waist, the fronts cut away below the button
    s += paint('M-7 40Q-17 42-24 46Q-27 50-26 58L-21 80Q-18 96-18.5 108L-20 138L-2 138L0 120L2 138L20 138L18.5 108Q18 96 21 80L26 58Q27 50 24 46Q17 42 7 40Z', suit, ink);
    s += `<path d="M-6.5 40L0 90L6.5 40Z" fill="${shirt}" stroke="${ink}" stroke-width=".85" filter="url(#line)"/>`;
    s += line('M-6.5 40L-11.5 60L-1.5 90M6.5 40L11.5 60L1.5 90', ink, 0.7) + `<circle cx="0" cy="104" r="1.1" fill="${ink}"/>`;
    if (cut === 'tux') s += `<path d="M-6.5 44.5L0 47L6.5 44.5L6.5 50L0 47.6L-6.5 50Z" fill="${tie}" stroke="${ink}" stroke-width=".6"/><path d="M-6.5 40L-11.5 60L-1.5 90L-5 60Z M6.5 40L11.5 60L1.5 90L5 60Z" fill="#000" opacity=".2"/>`;
    else s += `<path d="M-2 44L2 44L3 50L1.6 82L0 86L-1.6 82L-3 50Z" fill="${tie}" stroke="${ink}" stroke-width=".6"/>`;
    s += `<path d="M13 61L19 60L18.6 63.5L13.4 64.4Z" fill="${o.pocket || shirt}" opacity=".95"/>`;
    s += paint(taper(sleeveL, SLEEVE_W), suit, ink) + paint(taper(sleeveR, SLEEVE_W), suit, ink);
    if (left !== 'pocket') s += hand(sleeveL[4], skin, ink);
    s += hand(sleeveR[4], skin, ink);
    return s;
  }

  const IVORY = '#F6F1E7', CHARCOAL = '#2F3139';
  // The four people for each dress code. c = four colours from the couple's palette.
  function people(code, c) {
    if (code === 'blacktie') return [
      ['w', { cut: 'column', dress: c[0], hairStyle: 'long', clutch: c[3], right: 'clutch' }],
      ['m', { cut: 'tux', left: 'pocket', suit: CHARCOAL, shirt: IVORY, tie: CHARCOAL, trousers: CHARCOAL, pocket: IVORY }],
      ['w', { cut: 'aline', dress: c[1], hairStyle: 'bun', left: 'hip' }],
      ['m', { cut: 'tux', suit: c[2], shirt: IVORY, tie: CHARCOAL, trousers: CHARCOAL, pocket: IVORY }]];
    if (code === 'formal') return [
      ['w', { cut: 'oneshoulder', dress: c[0], hairStyle: 'bun', left: 'hip' }],
      ['m', { cut: 'suit', suit: c[2], shirt: IVORY, tie: c[1], trousers: c[2] }],
      ['w', { cut: 'column', dress: c[1], hairStyle: 'long', clutch: c[0], right: 'clutch' }],
      ['m', { cut: 'suit', suit: CHARCOAL, shirt: IVORY, tie: c[3], trousers: CHARCOAL, pocket: c[3], left: 'pocket' }]];
    if (code === 'cocktail') return [
      ['w', { cut: 'midi', dress: c[0], hairStyle: 'long', clutch: c[2], right: 'clutch' }],
      ['m', { cut: 'suit', suit: c[2], shirt: IVORY, tie: c[3], trousers: c[2] }],
      ['w', { cut: 'slip', dress: c[1], hairStyle: 'bob', left: 'hip' }],
      ['m', { cut: 'suit', suit: c[3], shirt: IVORY, tie: c[0], trousers: c[3], pocket: c[0], left: 'pocket' }]];
    return [
      ['w', { cut: 'flutter', dress: c[0], hairStyle: 'long', left: 'hip' }],
      ['m', { cut: 'shirt', shirt: c[2], trousers: IVORY }],
      ['w', { cut: 'tiered', dress: c[1], hairStyle: 'bun', clutch: c[3], right: 'clutch' }],
      ['m', { cut: 'shirt', shirt: c[3], trousers: '#D9CDB6' }]];
  }

  // The four people standing in a row, 440 × 300.
  function figures(code, colours, ink) {
    const c = [0, 1, 2, 3].map((i) => colours[i % colours.length]);
    const xs = [62, 168, 272, 378];
    return people(code, c).map(([kind, o], i) => {
      const look = { ...o, skin: SKIN[i], hair: HAIR[i] };
      return `<g transform="translate(${xs[i]} ${i % 2 ? 4 : 0})">${kind === 'w' ? woman(look, ink) : man(look, ink)}</g>`;
    }).join('');
  }

  // Watercolour bleed for the paint, and a slightly wavering hand-drawn line.
  const defs = () => `<filter id="wash" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="9" result="p"/><feColorMatrix in="p" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.45 1.08" result="pa"/><feComposite in="d" in2="pa" operator="in" result="patchy"/><feGaussianBlur in="patchy" stdDeviation="0.35"/></filter>` +
    `<filter id="line" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="0.9" xChannelSelector="R" yChannelSelector="G"/></filter>`;

  // The form fields for choosing a dress code, built into a page's form.
  function picker(box) {
    const esc = (t) => String(t).replace(/&/g, '&amp;');
    box.innerHTML = `<div class="field"><label for="attireCode">Dress code</label><select id="attireCode" name="attireCode"><option value="">Choose a dress code</option>${Object.entries(CODES).map(([id, c]) => `<option value="${id}">${esc(c.en)} · ${esc(c.lineEn)}</option>`).join('')}</select></div>
<div class="field"><span class="field-label">Colours for your guests · up to six</span><div class="attire-swatches" role="group" aria-label="Colours for your guests">${PALETTE.map(([id, name, hex]) => `<button type="button" data-attire-colour="${id}" aria-pressed="false" title="${esc(name)}"><span style="background:${hex}"></span><i>${esc(name)}</i></button>`).join('')}</div><input type="hidden" name="attireColours" id="attireColours"></div>
<div class="row2"><div class="field"><label for="attireAvoid">Kindly avoid (optional)</label><input id="attireAvoid" name="attireAvoid" maxlength="40" placeholder="e.g. white &amp; ivory"></div>
<div class="field"><label for="attireNote">A short note (optional)</label><input id="attireNote" name="attireNote" maxlength="60" placeholder="e.g. Flat shoes for the lawn"></div></div>`;
    const hidden = box.querySelector('#attireColours');
    const buttons = [...box.querySelectorAll('[data-attire-colour]')];
    const sync = () => { const on = hidden.value.split(',').filter(Boolean); buttons.forEach((b) => b.setAttribute('aria-pressed', String(on.includes(b.dataset.attireColour)))); };
    buttons.forEach((b) => b.addEventListener('click', () => {
      let on = hidden.value.split(',').filter(Boolean);
      const id = b.dataset.attireColour;
      on = on.includes(id) ? on.filter((x) => x !== id) : on.length < 6 ? [...on, id] : on;
      hidden.value = on.join(',');
      sync();
      hidden.dispatchEvent(new Event('input', { bubbles: true }));
    }));
    return { sync };
  }

  const api = { PALETTE, CODES, figures, defs, picker, colourOf: (id) => (PALETTE.find((p) => p[0] === id) || [])[2], nameOf: (id) => (PALETTE.find((p) => p[0] === id) || [])[1] };
  root.AttireArt = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
