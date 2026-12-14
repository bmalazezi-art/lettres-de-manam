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
  const HAIR = ['#4A3326', '#2B211D', '#2E211C', '#7A5236'];
  const f = (n) => Math.round(n * 10) / 10;

  const INKLINE = 0.62;
  const CR = (pts, widths, steps = 8) => { // smooth centre line with widths
    const sm = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let k = 0; k < steps; k++) {
        const t = k / steps, t2 = t * t, t3 = t2 * t, c = (a) => 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3);
        sm.push([c(0), c(1), widths[i] + (widths[i + 1] - widths[i]) * t]);
      }
    }
    const l = pts.length - 1; sm.push([pts[l][0], pts[l][1], widths[l]]);
    return sm;
  };
  // A limb that swells and narrows like a brush stroke.
  function limb(pts, widths) {
    const sm = CR(pts, widths), L = [], R = [];
    sm.forEach((q, i) => {
      const a = sm[Math.max(0, i - 1)], b = sm[Math.min(sm.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
      L.push(`${f(q[0] - (dy / n) * q[2] / 2)} ${f(q[1] + (dx / n) * q[2] / 2)}`); R.push(`${f(q[0] + (dy / n) * q[2] / 2)} ${f(q[1] - (dx / n) * q[2] / 2)}`);
    });
    return `M${L.join('L')}L${R.reverse().join('L')}Z`;
  }
  const mirror = (pts) => pts.map(([x, y]) => [-x, y]);
  const line = (d, ink, w = 0.5, op = 0.75) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-opacity="${op}" stroke-linecap="round"/>`;
  // Several shapes joined into one, with a single ink line around the outside (no seams where they meet).
  const joined = (ds, fill, ink, wash) => `<path d="${ds.join('')}" fill="none" stroke="${ink}" stroke-width="${INKLINE * 2}" stroke-linejoin="round"/>` + ds.map((d) => `<path d="${d}" fill="#FBF7EF"/>`).join('') + `<g${wash ? ' filter="url(#wash)"' : ''}>${ds.map((d) => `<path d="${d}" fill="${fill}"/>`).join('')}</g>`;
  // Cloth: the wash, a soft shadow down one side, a lit edge, folds, all kept inside the garment.
  function cloth(id, d, fill, ink, { folds = '', shade = '', light = '', pattern = '' } = {}) {
    return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="#FBF7EF"/><path d="${d}" fill="${fill}" filter="url(#wash)"/>` +
      `<g clip-path="url(#${id})">${shade ? `<path d="${shade}" fill="#1d1210" fill-opacity=".17" filter="url(#soft)"/>` : ''}${light ? `<path d="${light}" fill="#fff" fill-opacity=".34" filter="url(#soft)"/>` : ''}${pattern}${folds ? line(folds, ink, 0.42, 0.55) : ''}</g>` +
      `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${INKLINE}" stroke-linejoin="round" stroke-linecap="round"/>`;
  }

  const HAIR_BACK = {
    waves: 'M-1 2C-11 1-13 11-12 19C-11.5 27-16 32-14.5 41C-13.5 49-17 54-13 62C-9 60-9 52-8 45C-6 41-3 42 0 42C5 42 9 43 11 41C14 35 11.5 28 12 19C12.5 9 9 2-1 2Z',
    bob: 'M0 2C-11 2-13.5 11-13 20C-13 26-12 30-9 32C-7 30-7 26-7 22L7 22C7 26 7 30 9 32C12 30 13 26 13 20C13.5 11 11 2 0 2Z',
    bun: 'M2.6-3.4C7-4.4 9.8-1 8.6 2.6C7.4 6 1 6 0 2.6C-.8-.6 .2-3 2.6-3.4Z', short: ''
  };
  const HAIR_TOP = {
    waves: 'M-8.6 18C-11 8-6 1.5 1 2C9 2.5 10.5 10 8.8 18C8 12 5 8.5 1.5 7C-1 10-6 11-8.6 18Z',
    bob: 'M-8.8 19C-11 8-6 1.6 0 2C9 2.2 10.8 10 8.9 19C8.4 13 6 9.5 3 8C-2 10-7 11-8.8 19Z',
    bun: 'M-8.4 16.5C-10 7-5 2 0.5 2C7 2 10 8 8.4 16.5C7.6 11 4.5 7.6 0 7.4C-4.5 7.6-7.6 11-8.4 16.5Z',
    short: 'M-8.6 15.5C-11 7-7 0.5 0 0.8C5-1 11 4 9 15.5C8.4 11.5 7.4 9 5.4 7.8C1 9-4 7.4-6.2 8.6C-7.6 10-8.2 12.5-8.6 15.5Z'
  };
  const FACE = 'M0 4.5C5.6 4.5 8 9 7.8 15C7.6 21.5 4 27 0 27C-4 27-7.6 21.5-7.8 15C-8 9-5.6 4.5 0 4.5Z';
  const hairPath = (d, hair) => (d ? `<path d="${d}" fill="${hair}" filter="url(#wash)"/>` : '');

  // ───── women ─────
  const CHEST = 'M-2.9 23C-2.8 30-3 34.5-6 37C-9.5 39.4-13.6 39.8-15.6 43C-16.8 46-15 57-12.6 64L12.6 64C15 57 16.8 46 15.6 43C13.6 39.8 9.5 39.4 6 37C3 34.5 2.8 30 2.9 23Z';
  const ARM = {
    down: [[-13.6, 45], [-17, 62], [-18.6, 80], [-21, 100], [-23.4, 116], [-24, 122], [-23.6, 129]],
    hip: [[-13.6, 45], [-19.5, 60], [-26.5, 77], [-21, 88], [-13.5, 97], [-10.5, 100], [-6.5, 101.5]],
    clutch: [[-13.6, 45], [-18, 62], [-20.4, 80], [-13, 91], [-4, 99], [-0.5, 101.5], [3.5, 102.5]],
    // both hands meeting at the waist, holding flowers
    posy: [[-13.6, 45], [-18, 62], [-19.6, 80], [-12, 93], [-5, 99], [-2.4, 101], [0, 102]]
  };
  const ARM_W = [5.6, 5.1, 4.3, 3.6, 2.5, 3.3, 1];
  const V = 'M-12.6 53C-10.6 48-8.6 45-8.4 38.6L-7 38.2C-6 46-2.6 54 0 59C2.6 54 6 46 7 38.2L8.4 38.6C8.6 45 10.6 48 12.6 53';
  const HEART = 'M-13 54C-11 48.6-4.6 48-0 53.6C4.6 48 11 48.6 13 54';
  const DRESSES = {
    column: { d: V + 'C13 64 9.6 78 7.8 91C12 102 15.4 112 16 126C16.6 170 19 222 26 262C31 281 43 287 53 290C34 295-6 294-20 290C-18 240-17.6 172-15.8 126C-15.4 112-12 102-7.8 91C-9.6 78-13 64-12.6 53Z',
      folds: 'M-5 98C-8 150-10 220-12 290M2 96C4 150 6 210 10 290M7 104C10 160 14 230 30 288M9 130C12 190 19 250 44 289M-7 91C-2 94 4 93 8 88M-6 84C-1 87 4 86 8 82',
      shade: 'M8 92C13 112 15 180 24 250C30 276 44 284 56 292L24 296C12 240 8 160 8 92Z', light: 'M-12 108C-15 150-15 220-15 286L-9 286C-9 220-9 150-8 108Z' },
    aline: { d: HEART + 'C13.4 65 10 79 8 91C20 122 38 206 51 281C46 288 41 283 34 288C26 293 18 286 8 290C-2 294-12 287-22 290C-32 294-42 285-51 282C-38 206-20 122-8 91C-10 79-13.4 65-13 54Z',
      folds: 'M-6 94C-16 140-28 220-34 290M-3 94C-9 150-15 220-18 290M0 94C0 150-2 220-2 292M4 94C10 150 14 220 16 289M6 94C18 140 28 220 33 287M8 96C22 140 36 220 44 285M-7 96C-20 140-36 220-44 286M-9 70C-4 74 3 74 10 69',
      shade: 'M6 92C16 130 22 220 24 292L54 292C44 210 26 130 8 91Z', light: 'M-8 98C-20 140-32 220-38 288L-27 290C-22 220-12 140-5 98Z' },
    oneshoulder: { d: 'M-13 56C-8 55-1 47 7 37.4C10 38.6 13 40 15.4 43C16 49 14 60 12 70C10 78 9 84 8 91C15 106 25 180 36 284C24 292 10 288-2 291C-12 293-24 290-34 285C-28 190-18 110-8 91C-9.6 79-13 66-13 56Z',
      folds: 'M13 43C4 56-6 68-9 82M14 48C8 62-2 76-7 88M8 91C-4 130-16 210-22 289M5 96C0 150-4 220-5 291M8 100C10 150 12 220 14 289M9 104C18 160 24 220 28 287',
      shade: 'M8 92C16 130 18 220 20 292L38 290C30 190 18 110 8 91Z', light: 'M-9 100C-18 150-24 220-27 286L-19 288C-14 220-8 150-4 100Z',
      before: 'M12 41C21 46 24 80 27 120C30 170 33 220 40 262C32 266 27 262 23 264C22 200 18 120 8 60Z' },
    midi: { d: 'M-13.6 46C-6 50.5 6 50.5 13.6 46C14.6 58 10 78 8 91C18 112 31 160 38 205C32 212 26 207 18 211C10 215 2 209-6 212C-16 216-26 208-38 206C-31 160-18 112-8 91C-10 78-14.6 58-13.6 46Z',
      folds: 'M-6 94C-14 130-22 170-26 210M-3 94C-6 130-9 170-11 213M1 94C3 130 4 170 4 211M5 94C11 130 16 170 18 210M7 95C18 130 25 170 29 208',
      shade: 'M6 92C13 120 17 170 19 214L40 210C32 160 19 112 8 91Z', light: 'M-7 98C-16 130-24 170-29 208L-20 211C-15 170-8 130-4 98Z', hem: 208 },
    slip: { d: V + 'C13 64 9.6 78 8 91C13 102 16 114 16.4 126C17 150 18.6 172 20 189C12 194 2 190-6 192C-11 193-15 192-19 190C-18 170-17 150-16.2 126C-15.8 114-12.6 102-8 91C-9.6 78-13 64-12.6 53Z',
      folds: 'M8 92C0 102-10 108-15.6 116M9 96C2 110-8 118-15.8 126M6 100C5 130 4 160 3 190M10 112C12 140 13 165 14 190',
      shade: 'M8 94C12 120 12 160 12 194L22 192C19 160 17 112 8 91Z', light: 'M-11 108C-14 130-14 160-14 190L-8 191C-8 160-8 130-7 108Z', hem: 189 },
    flutter: { d: V + 'C13 64 9.6 78 8 91C18 112 32 172 40 226C34 233 28 227 20 231C12 235 4 229-4 232C-14 236-22 229-30 231C-34 232-38 230-41 227C-32 172-18 112-8 91C-9.6 78-13 64-12.6 53Z',
      folds: 'M-24 158C-14 163-8 158 0 161C8 164 16 158 25 158M-6 94C-11 120-16 140-19 158M0 94C0 120 1 140 1 160M6 94C11 120 16 140 19 158M-24 162C-27 190-29 210-30 230M-11 162C-12 190-13 210-13 233M4 163C4 190 4 210 4 230M16 162C19 190 21 210 22 230',
      shade: 'M6 92C16 130 22 190 22 234L42 230C34 172 20 112 8 91Z', light: 'M-8 98C-18 130-28 190-33 230L-24 232C-18 190-10 130-5 98Z', hem: 228, flutter: true, floral: true },
    // the bride: a lace ball gown with a little train
    bridal: { d: HEART + 'C13.4 65 10 79 8 91C24 118 46 200 62 280C58 290 50 286 42 292C30 296 18 289 6 294C-6 297-20 290-32 294C-44 297-56 288-64 283C-48 200-24 118-8 91C-10 79-13.4 65-13 54Z',
      folds: 'M-6 94C-20 140-36 220-46 290M-3 94C-11 150-18 220-22 292M0 94C0 150-1 220-2 294M3 94C11 150 18 220 22 292M6 94C20 140 36 220 46 290M-9 70C-4 74 3 74 10 69',
      shade: 'M6 92C18 130 28 220 30 296L64 290C48 210 26 130 8 91Z', light: 'M-8 98C-22 140-38 220-48 290L-36 292C-28 220-14 140-5 98Z', lace: true },
    tiered: { d: 'M-14.6 49C-8 54 8 54 14.6 49C14 62 10 78 8 91C18 116 34 206 43 284C36 291 28 285 20 289C10 293 0 287-10 290C-22 294-32 287-43 285C-34 206-18 116-8 91C-10 78-14 62-14.6 49Z',
      folds: 'M-20 148C-10 153 8 153 21 148M-32 214C-16 221 14 221 33 214M-5 94C-9 112-13 130-15 148M0 94C0 112 1 130 1 151M6 94C10 112 14 130 16 149M-18 152C-21 172-25 194-27 214M-6 153C-7 174-8 196-9 218M7 153C9 174 10 196 11 218M18 152C21 172 26 194 28 215M-29 219C-32 240-35 264-36 287M-12 221C-13 244-14 268-15 290M6 221C7 244 8 268 8 288M24 219C27 240 30 264 32 287',
      shade: 'M6 92C18 140 26 220 27 292L46 288C36 206 20 116 8 91Z', light: 'M-8 98C-20 150-31 220-37 286L-27 288C-21 220-11 150-5 98Z', puff: true }
  };
  const FLOWERS = [[-5, 66], [6, 76], [-4, 84], [-9, 108], [7, 106], [0, 122], [-15, 132], [14, 134], [-5, 144], [22, 152], [-22, 170], [-8, 178], [10, 174], [27, 184], [-28, 196], [-14, 206], [3, 200], [18, 208], [32, 216], [-32, 222], [-4, 224]];
  // A bouquet: greenery, a dome of roses in the couple's colours, and ribbon tails.
  function bouquet(id, x, y, z, cols, ribbon, ink) {
    const k = (n) => f(n * z);
    let s = '';
    if (ribbon) s += cloth(id + 'r', `M${x - k(2)} ${y + k(4)}C${x - k(6)} ${y + k(20)} ${x - k(2)} ${y + k(34)} ${x - k(7)} ${y + k(52)}L${x - k(3)} ${y + k(50)}L${x - k(1)} ${y + k(54)}C${x + k(2)} ${y + k(36)} ${x - k(1)} ${y + k(20)} ${x + k(2)} ${y + k(5)}ZM${x + k(1)} ${y + k(4)}C${x + k(5)} ${y + k(18)} ${x + k(9)} ${y + k(30)} ${x + k(8)} ${y + k(46)}L${x + k(11)} ${y + k(44)}L${x + k(13)} ${y + k(47)}C${x + k(13)} ${y + k(30)} ${x + k(8)} ${y + k(16)} ${x + k(4)} ${y + k(4)}Z`, ribbon, ink, {});
    s += line(`M${x - k(2)} ${y}L${x - k(3)} ${y + k(16)}M${x} ${y}L${x} ${y + k(17)}M${x + k(2)} ${y}L${x + k(3)} ${y + k(16)}`, ink, .5, .8);
    const leaf = (a, len, c) => { const r = (a * Math.PI) / 180, w = len * .32; return `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0C${f(len * .3)} ${f(-w)} ${f(len * .75)} ${f(-w * .8)} ${f(len)} 0C${f(len * .75)} ${f(w * .8)} ${f(len * .3)} ${f(w)} 0 0Z" fill="${c}" stroke="${ink}" stroke-width=".35" stroke-opacity=".7"/>`; };
    s += [-172, -150, -128, -106, -84, -62, -38, -16, -196, 10].map((a, i) => leaf(a, (15 + (i % 3) * 3) * z, i % 2 ? '#7B8758' : '#5F6C45')).join('');
    const spots = [[0, -3, 5.6], [-7.4, -1, 5], [7.4, -1, 5], [-3.8, -9, 5], [4.2, -9.2, 5], [-10.6, -7.4, 4], [10.6, -7.4, 4], [0, -14.6, 4.4], [-5.4, 4.4, 4.2], [5.4, 4.4, 4.2]];
    spots.forEach(([dx, dy, r], i) => {
      const c = cols[i % cols.length], cx = x + dx * z, cy = y + dy * z, rr = r * z;
      s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(rr)}" fill="${c}" stroke="${ink}" stroke-width=".35" stroke-opacity=".75"/>` +
        `<path d="M${f(cx - rr * .5)} ${f(cy)}C${f(cx - rr * .5)} ${f(cy - rr * .55)} ${f(cx + rr * .5)} ${f(cy - rr * .55)} ${f(cx + rr * .45)} ${f(cy + rr * .05)}C${f(cx + rr * .4)} ${f(cy + rr * .45)} ${f(cx - rr * .2)} ${f(cy + rr * .45)} ${f(cx - rr * .2)} ${f(cy + rr * .05)}M${f(cx - rr * .85)} ${f(cy + rr * .2)}C${f(cx - rr * .6)} ${f(cy + rr * .9)} ${f(cx + rr * .7)} ${f(cy + rr * .9)} ${f(cx + rr * .85)} ${f(cy + rr * .2)}" fill="none" stroke="${ink}" stroke-width=".35" stroke-opacity=".55"/>` +
        `<circle cx="${f(cx - rr * .3)}" cy="${f(cy - rr * .35)}" r="${f(rr * .3)}" fill="#fff" fill-opacity=".35"/>`;
    });
    [[-12, -1], [12, -2], [-6, -15], [7, -15], [0, 8]].forEach(([dx, dy]) => { s += `<circle cx="${f(x + dx * z)}" cy="${f(y + dy * z)}" r="${f(1.1 * z)}" fill="#fff" stroke="${ink}" stroke-width=".25" stroke-opacity=".6"/>`; });
    return s;
  }
  const VEIL = 'M-5 4C-19 12-27 56-31 108C-37 178-50 238-66 293C-34 301 34 301 66 293C50 238 37 178 31 108C27 56 19 12 5 4Z';
  const rand = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  // little lace flowers scattered over the skirt, more towards the hem
  const LACE = Array.from({ length: 64 }, (_, i) => { const y = 100 + Math.sqrt(rand(i)) * 184, half = 9 + (y - 91) * 0.28; return [f((rand(i + 101) * 2 - 1) * half * 0.9), f(y)]; });

  function woman(id, o, ink) {
    const { dress, skin, hair, cut, hairStyle, left = 'down', right = 'down' } = o, D = DRESSES[cut];
    let s = '';
    if (o.veil) s += `<path d="${VEIL}" fill="#fff" fill-opacity=".5" stroke="${ink}" stroke-width=".4" stroke-opacity=".4"/>` + line('M-14 60C-20 140-28 220-38 294M14 60C20 140 28 220 38 294M0 40C0 140 0 220 0 296', ink, .3, .25);
    s += hairPath(HAIR_BACK[hairStyle], hair);
    if (D.before) s += cloth(id + 'b', D.before, dress, ink, { folds: 'M14 60C22 120 26 200 32 264M11 60C17 120 22 200 27 264', shade: D.before });
    if (D.hem) {
      const y = D.hem - 6;
      s += joined([limb([[-5, y], [-6.4, y + 26], [-5, 262], [-4.4, 278], [-3.6, 288]], [7.6, 7.2, 4.2, 3, 3.4]), limb([[6, y], [8, y + 26], [9, 262], [10, 278], [12, 288]], [7.6, 7.2, 4.2, 3, 3.4])], skin, ink);
      s += `<path d="M-7 280C-6.6 286-4 290-1 293.4C-3 294.2-5.6 292.6-6.4 290L-7.4 293.6ZM7.6 280C8.4 286 11 290 15 293.4C13 294.2 9.6 292.6 8.6 290L7.4 293.6Z" fill="${ink}"/>`;
    } else s += `<path d="M-9 288C-6 286-3 290-2 294L-10 293.6Z" fill="${ink}" opacity=".85"/>`;
    const aL = ARM[left], aR = mirror(ARM[right]);
    const inFront = (p) => p !== 'down';
    const arms = [[aL, left], [aR, right]];
    s += joined([CHEST, ...arms.map(([a]) => limb(a, ARM_W))], skin, ink);
    s += `<path d="M-2.9 25C-1 29 2 29 2.9 25L3 31C1 33-2 31-2.9 27Z" fill="#5b3426" opacity=".28"/>` + line('M-8.6 41.4C-6 42-3.6 42.4-1.6 43.6M8.6 41.4C6 42 3.6 42.4 1.6 43.6', ink, 0.35, 0.45);
    s += `<path d="${FACE}" fill="${skin}" stroke="${ink}" stroke-width=".55"/><path d="M-1.9 21.4C-.8 20.6 .8 20.6 1.9 21.4C.9 22.8-.9 22.8-1.9 21.4Z" fill="#A4544C"/>` + line('M-5 14.6C-4 15.5-2.8 15.5-1.9 14.8M1.9 14.8C2.8 15.5 4 15.5 5 14.6', ink, 0.5, 0.8) + hairPath(HAIR_TOP[hairStyle], hair);
    if (hairStyle !== 'waves') s += `<circle cx="-7.6" cy="20" r=".8" fill="#D8B878"/><circle cx="7.6" cy="20" r=".8" fill="#D8B878"/>`;
    const pattern = D.lace ? LACE.map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 41})" fill="#fff" stroke="${ink}" stroke-width=".22" stroke-opacity=".45">${[0, 72, 144, 216, 288].map((a) => `<ellipse transform="rotate(${a})" cy="-1.6" rx=".9" ry="1.6"/>`).join('')}</g>`).join('') : D.floral ? FLOWERS.map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 47})"><circle cx="0" cy="-1.5" r="1.35" fill="#fff" fill-opacity=".85"/><circle cx="1.4" cy=".7" r="1.35" fill="#fff" fill-opacity=".85"/><circle cx="-1.4" cy=".7" r="1.35" fill="#fff" fill-opacity=".85"/><circle r=".7" fill="#C2A064"/><path d="M2.6 1.6C4.4 1.4 5.4 2.4 5.8 3.8C4.2 3.8 3 3 2.6 1.6Z" fill="#6E7A50"/></g>`).join('') : '';
    s += cloth(id, D.d, dress, ink, { folds: D.folds, shade: D.shade, light: D.light, pattern });
    s += line('M-7.8 91C-3 93.4 3 93.4 7.8 91', ink, 0.55, 0.7);
    if (D.flutter) s += cloth(id + 'l', 'M-8.4 39C-15 38-22 44-24.6 55C-21 54-19.6 57-16.6 55C-14 57-12.8 54-11.6 52Z', dress, ink, { folds: 'M-10 41C-15 45-18 50-19.6 55M-9.6 43C-12 47-13.6 51-14.4 55' }) + cloth(id + 'r', 'M8.4 39C15 38 22 44 24.6 55C21 54 19.6 57 16.6 55C14 57 12.8 54 11.6 52Z', dress, ink, { folds: 'M10 41C15 45 18 50 19.6 55M9.6 43C12 47 13.6 51 14.4 55', shade: 'M14 40L26 58L12 58Z' });
    if (D.puff) s += cloth(id + 'l', 'M-14.4 50C-18 44.6-24.6 47-25.4 55C-26 62-22 66-18.4 65C-15.6 64-13.4 59-13 55Z', dress, ink, { folds: 'M-14.6 51C-19 53-21 58-20.6 64M-14.2 53C-16 56-17 60-17.4 64' }) + cloth(id + 'r', 'M14.4 50C18 44.6 24.6 47 25.4 55C26 62 22 66 18.4 65C15.6 64 13.4 59 13 55Z', dress, ink, { folds: 'M14.6 51C19 53 21 58 20.6 64M14.2 53C16 56 17 60 17.4 64', shade: 'M20 46L28 66L16 66Z' });
    // a hand resting on the hip or holding a clutch comes in front of the dress
    arms.forEach(([a, p]) => { if (inFront(p)) s += joined([limb(a.slice(2), ARM_W.slice(2))], skin, ink) + `<circle cx="${a[2][0]}" cy="${a[2][1]}" r="2.05" fill="${skin}"/>`; });
    if (o.bouquet) s += bouquet(id + 'q', 0, 100, o.bouquetSize || 1, o.bouquet, o.ribbon, ink);
    if (o.crown) s += [[-6, 7], [-2.6, 5], [1, 4.4], [4.6, 5.2], [7.6, 7.4]].map(([cx, cy], i) => `<circle cx="${cx}" cy="${cy}" r="1.5" fill="${o.crown[i % o.crown.length]}" stroke="${ink}" stroke-width=".25"/>`).join('');
    if (o.clutch) {
      const h = right === 'clutch' ? aR[6] : left === 'clutch' ? aL[6] : [22, 126];
      s += cloth(id + 'c', `M${h[0] - 8} ${h[1] - 1}C${h[0] - 3} ${h[1] - 2.4} ${h[0] + 3} ${h[1] - 2.4} ${h[0] + 7} ${h[1] - 1}L${h[0] + 6.4} ${h[1] + 7}C${h[0] + 2} ${h[1] + 8.4} ${h[0] - 3} ${h[1] + 8.4} ${h[0] - 7.4} ${h[1] + 7}Z`, o.clutch, ink, { folds: `M${h[0] - 8} ${h[1]}L${h[0] - 0.5} ${h[1] + 4}L${h[0] + 7} ${h[1]}` }) + `<circle cx="${f(h[0] - 0.5)}" cy="${f(h[1] + 4)}" r=".8" fill="#D8B878"/>`;
    }
    return s;
  }

  // ───── men ─────
  const MSLEEVE = { down: [[-14.5, 46.6], [-20.4, 54], [-22.6, 68], [-23.6, 86], [-24.4, 106], [-24.6, 120]], pocket: [[-14.5, 46.6], [-20.6, 54], [-24.4, 68], [-27, 84], [-22.4, 102], [-17.6, 116]] };
  const MS_W = [4, 9.6, 9.8, 8.4, 7.2, 6.2];
  const JACKET = 'M-5.2 36.6C-9 40-16 40.6-20.4 43.4C-24 46-23.6 54-21.6 64C-18.6 80-15.4 90-15.8 102C-16.4 116-18 128-18.4 138C-12.6 141.4-6.4 140.6-3.4 136C-2 124-.6 114 .6 105C2 116 4.6 128 8.4 137.6C12 140.4 16 140 18.6 138C18 128 16.4 116 15.8 102C15.4 90 18.6 80 21.6 64C23.6 54 24 46 20.4 43.4C16 40.6 9 40 5.2 36.6Z';
  const SHIRT = 'M-5 37C-12 40-18 41.4-21 45C-23 52-19 72-17.4 90C-16.6 108-17 124-17.6 136C-8 139.6 8 139.6 17.6 136C17 124 16.6 108 17.4 90C19 72 23 52 21 45C18 41.4 12 40 5 37Z';
  const TROUSERS = 'M-16 130C-17.8 170-17 230-15.6 285C-12 287-8.6 287-5.4 285C-5.4 240-3.4 190 .4 154C3.4 190 6 240 7.4 285C10.6 287 14.6 287 18 285C19 230 18.4 170 16 130Z';
  function man(id, o, ink) {
    const { suit, shirt, tie, trousers, skin, hair, cut, left = 'down' } = o;
    let s = `<path d="M-15.4 283C-19 288-21.4 291-21 293.6L-6 293.6L-5.4 283ZM7.4 283L8 293.6L23.4 293.6C23.6 291 21 288 17.8 283Z" fill="#2b1c17"/>`;
    s += cloth(id + 't', TROUSERS, trousers, ink, { folds: 'M-10.6 146C-11.6 190-11 240-10.6 285M12 146C13 190 13.4 240 12.8 285M0 138L.4 154', shade: 'M9 132C14 190 14.6 240 15.4 290L20 290L18.6 130ZM-3 160C-5 200-5.4 250-6.4 290L-4 290L0 156Z', light: 'M-15 140C-16 190-15 240-14 284L-12 284C-13 240-13 190-12 140Z' });
    const aL = MSLEEVE[left], aR = mirror(MSLEEVE.down), handR = limb([[24.6, 120], [24.9, 126], [24.4, 134]], [4.4, 5, 1.6]), handL = limb([[-24.6, 120], [-24.9, 126], [-24.4, 134]], [4.4, 5, 1.6]);
    const neck = 'M-4 22C-3.8 30-4.4 34-7 38L0 47L7 38C4.4 34 3.8 30 4 22Z';
    if (cut === 'vest' || cut === 'braces') {
      // shirt sleeves rolled up, with a waistcoat, or braces and a bow tie
      const fore = (m) => limb(m([[-23.6, 84], [-24.4, 104], [-24.8, 118], [-25, 124], [-24.4, 132]]), [5.6, 4.8, 3.6, 4.6, 1.4]);
      s += joined([fore((p) => p), fore(mirror)], skin, ink);
      const slv = [limb(MSLEEVE.down.slice(0, 4).concat([[-23.8, 90]]), [4, 9.6, 9.8, 8.8, 8.8]), limb(mirror(MSLEEVE.down.slice(0, 4).concat([[-23.8, 90]])), [4, 9.6, 9.8, 8.8, 8.8])];
      s += joined([SHIRT, ...slv], shirt, ink, true) + line('M-28 87C-25 88.6-22 88.6-19.4 87.6M28 87C25 88.6 22 88.6 19.4 87.6', ink, .45, .6);
      if (cut === 'vest') s += cloth(id + 'v', 'M-6 38C-11 41-15 42-16.6 45C-18.4 58-16.6 80-16.8 100C-17 114-17.4 124-17 132L-6 136L0 129L6 136L17 132C17.4 124 17 114 16.8 100C16.6 80 18.4 58 16.6 45C15 42 11 41 6 38L0 66Z', o.waistcoat || suit, ink, { folds: 'M0 66L0 129M-12 100L-5 101M12 100L5 101', shade: 'M8 40L18 46L18 134L8 134Z' }) + [76, 88, 100, 112].map((y) => `<circle cx=".2" cy="${y}" r=".75" fill="${ink}"/>`).join('');
      else s += `<path d="M-11.6 44L-9.6 136M11.6 44L9.6 136" stroke="${o.waistcoat || suit}" stroke-width="3.4"/>` + line('M-13.3 44L-11.3 136M-9.9 44L-7.9 136M9.9 44L7.9 136M13.3 44L11.3 136', ink, .4, .7) + line('M0 50L0 128', ink, .45, .6);
      s += `<path d="${neck}" fill="${skin}"/><path d="M-5 34.6L-7.4 38.6L-2.6 45.6L0 42.6L2.6 45.6L7.4 38.6L5 34.6L0 42.4Z" fill="${shirt}" stroke="${ink}" stroke-width=".45" stroke-linejoin="round"/>`;
      if (cut === 'braces') s += `<path d="M0 44.6C-2 42.6-5.6 42.2-6.4 43.2C-6.8 45-6.8 47-6.2 48.2C-4.6 48.8-2 47.4 0 45.8C2 47.4 4.6 48.8 6.2 48.2C6.8 47 6.8 45 6.4 43.2C5.6 42.2 2 42.6 0 44.6Z" fill="${tie}"/>`;
      else s += `<path d="M-1.8 43.4L1.8 43.4L2 47L3 64L0 68L-3 64L-2 47Z" fill="${tie}" stroke="${ink}" stroke-width=".4" stroke-linejoin="round"/>`;
    } else if (cut === 'shirt') {
      const fore = (m) => limb(m([[-23.6, 84], [-24.4, 104], [-24.8, 118], [-25, 124], [-24.4, 132]]), [5.6, 4.8, 3.6, 4.6, 1.4]);
      s += joined([fore((p) => p), fore(mirror)], skin, ink);
      const slv = [limb(MSLEEVE.down.slice(0, 4).concat([[-23.8, 90]]), [4, 9.6, 9.8, 8.8, 8.8]), limb(mirror(MSLEEVE.down.slice(0, 4).concat([[-23.8, 90]])), [4, 9.6, 9.8, 8.8, 8.8])];
      s += joined([SHIRT, ...slv], shirt, ink, true);
      s += `<path d="M12 46C17 80 14 110 15 137L18 136L18 90L21 60Z" fill="#1d1210" fill-opacity=".14" filter="url(#soft)"/>`;
      s += line('M0 52L.4 137.6M-17.4 68C-18.4 76-19 82-19.6 88M17.4 68C18.4 76 19 82 19.6 88M-12 120C-6 124-3 122 0 126M13 108C8 114 5 116 1 117M-28 87C-25 88.6-22 88.6-19.4 87.6M28 87C25 88.6 22 88.6 19.4 87.6', ink, 0.45, 0.6);
      s += [64, 78, 92, 106, 120].map((y) => `<circle cx=".2" cy="${y}" r=".75" fill="#FBF7EF" stroke="${ink}" stroke-width=".3"/>`).join('');
      s += `<path d="${neck}" fill="${skin}"/><path d="M-5.4 35.4L-9.4 40.6L-4.6 49.6L0 49ZM5.4 35.4L9.4 40.6L4.6 49.6L0 49Z" fill="${shirt}" stroke="${ink}" stroke-width=".55" stroke-linejoin="round"/>` + line('M-5.4 36L0 49L5.4 36', ink, 0.45, 0.7);
    } else {
      s += joined(left === 'pocket' ? [handR] : [handL, handR], skin, ink);
      s += `<path d="M-27.6 118L-21.4 118L-21.4 122.4L-27.8 122.4ZM27.6 118L21.4 118L21.4 122.4L27.8 122.4Z" fill="#FBF7EF" stroke="${ink}" stroke-width=".4"${left === 'pocket' ? ' clip-path="inset(0 0 0 50%)"' : ''}/>`;
      s += `<path d="M-8 37L0 106L8 37Z" fill="${shirt}"/>` + joined([JACKET, limb(aL, MS_W), limb(aR, MS_W)], suit, ink, true);
      s += `<path d="M11 44C18 70 11 100 13 138L19 138L16 100L22 60ZM-19 58C-17 80-14 94-15 112L-12 110C-11 92-14 76-16 58Z" fill="#000" fill-opacity=".16" filter="url(#soft)"/>`;
      s += `<path d="M-5.6 36.6L0 104L5.6 36.6Z" fill="${shirt}"/><path d="${neck}" fill="${skin}"/>`;
      if (o.waistcoat) s += `<path d="M-4.4 54L0 66L4.4 54L7.6 92L.4 104L-7 92Z" fill="${o.waistcoat}" stroke="${ink}" stroke-width=".45" stroke-linejoin="round"/>` + [72, 80, 88].map((y) => `<circle cx=".3" cy="${y}" r=".7" fill="${ink}"/>`).join('');
      s += `<path d="M-5 34.6L-7.4 38.6L-2.6 45.6L0 42.6L2.6 45.6L7.4 38.6L5 34.6L0 42.4Z" fill="#FBF7EF" stroke="${ink}" stroke-width=".45" stroke-linejoin="round"/>`;
      if (cut === 'tux') s += `<path d="M0 44.6C-2 42.6-5.6 42.2-6.4 43.2C-6.8 45-6.8 47-6.2 48.2C-4.6 48.8-2 47.4 0 45.8C2 47.4 4.6 48.8 6.2 48.2C6.8 47 6.8 45 6.4 43.2C5.6 42.2 2 42.6 0 44.6Z" fill="${tie}"/>` + [58, 70, 82].map((y) => `<circle cy="${y}" r=".8" fill="#2b1c17"/>`).join('');
      else s += `<path d="M-1.8 43.4L1.8 43.4L2 47L3.2 88L.2 96L-2.8 88L-2 47Z" fill="${tie}" stroke="${ink}" stroke-width=".4" stroke-linejoin="round"/>`;
      const lap = cut === 'tux' ? 'M-6.6 36.4C-11 48-10 70 .4 105C-1.6 84-4 60-5.4 38ZM6.6 36.4C11 48 10 70 .4 105C1.6 84 4 60 5.4 38Z' : 'M-6.6 36.4C-9.6 44-12 52-12.4 57L-8.6 57.6L-10.4 62C-8 78-4 92 .4 105C-1.6 84-4 60-5.4 38ZM6.6 36.4C9.6 44 12 52 12.4 57L8.6 57.6L10.4 62C8 78 4 92 .4 105C1.6 84 4 60 5.4 38Z';
      s += `<path d="${lap}" fill="${suit}"/><path d="${lap}" fill="${cut === 'tux' ? '#0b0a0c' : '#fff'}" fill-opacity="${cut === 'tux' ? 0.34 : 0.08}" stroke="${ink}" stroke-width=".5" stroke-linejoin="round"/>`;
      s += line('M-17.4 66C-18 78-18.6 92-19 108M17.4 66C18 78 18.6 92 19 108M.6 105C0 116-1.6 128-3.4 136M-14.6 114L-7.6 115.4M14.6 114L9 115.4', ink, 0.5, 0.65) + `<circle cx=".2" cy="107" r="1" fill="${ink}"/>`;
      s += `<path d="M11 61.6L12.4 57.6L14 60L15.6 57.4L17 61Z" fill="${o.pocket || shirt}" stroke="${ink}" stroke-width=".3"/>`;
    }
    if (o.bout) s += line('M-12.6 62L-11 70', '#5F6C45', 1) + `<path d="M-12.4 62C-16 60-17 66-13 66Z" fill="#6E7A50"/><circle cx="-12" cy="59.6" r="3" fill="${o.bout}" stroke="${ink}" stroke-width=".35"/>` + line('M-13.4 59.4C-13 58.2-11 58.2-10.8 59.8', ink, .3, .6);
    s += `<path d="M-3.9 25C-1.4 30 2.4 30 3.9 25L4.2 32C1.6 34.6-2.6 33-3.9 28Z" fill="#5b3426" opacity=".28"/><path d="M-7.6 14C-9.6 13-10 18-7.4 19ZM7.6 14C9.6 13 10 18 7.4 19Z" fill="${skin}" stroke="${ink}" stroke-width=".45"/>`;
    s += `<path d="${FACE}" fill="${skin}" stroke="${ink}" stroke-width=".55"/>`;
    if (o.beard) s += `<path d="M-7.7 15.6C-7.4 22 4-27.6 0 27.6Z" fill="none"/><path d="M-7.7 15.4C-6.6 18.4-4.6 19-2.4 18.8C-.8 18.2 .8 18.2 2.4 18.8C4.6 19 6.6 18.4 7.7 15.4C7.4 22.6 4 27.8 0 27.8C-4 27.8-7.4 22.6-7.7 15.4Z" fill="${hair}" fill-opacity=".8"/>`;
    s += line('M-4.8 14.6C-3.8 15.3-2.8 15.3-2 14.8M2 14.8C2.8 15.3 3.8 15.3 4.8 14.6M-1.6 21.6C-.6 22.1 .6 22.1 1.6 21.6', ink, 0.5, o.beard ? 0.9 : 0.75) + hairPath(HAIR_TOP.short, hair);
    return s;
  }

  const IVORY = '#F6F1E7', CHARCOAL = '#2F3139';
  // The four people for each dress code. c = four colours from the couple's palette.
  function people(code, c) {
    if (code === 'blacktie') return [
      ['w', { cut: 'column', dress: c[0], hairStyle: 'waves', clutch: c[3], right: 'clutch' }],
      ['m', { cut: 'tux', left: 'pocket', suit: CHARCOAL, shirt: IVORY, tie: CHARCOAL, trousers: CHARCOAL, pocket: IVORY }],
      ['w', { cut: 'aline', dress: c[1], hairStyle: 'bun', left: 'hip' }],
      ['m', { cut: 'tux', suit: c[2], shirt: IVORY, tie: CHARCOAL, trousers: CHARCOAL, pocket: IVORY }]];
    if (code === 'formal') return [
      ['w', { cut: 'oneshoulder', dress: c[0], hairStyle: 'bun', left: 'hip' }],
      ['m', { cut: 'suit', suit: c[2], shirt: IVORY, tie: c[1], trousers: c[2] }],
      ['w', { cut: 'column', dress: c[1], hairStyle: 'waves', clutch: c[0], right: 'clutch' }],
      ['m', { cut: 'suit', suit: CHARCOAL, shirt: IVORY, tie: c[3], trousers: CHARCOAL, pocket: c[3], left: 'pocket' }]];
    if (code === 'cocktail') return [
      ['w', { cut: 'midi', dress: c[0], hairStyle: 'waves', clutch: c[2], right: 'clutch' }],
      ['m', { cut: 'suit', suit: c[2], shirt: IVORY, tie: c[3], trousers: c[2] }],
      ['w', { cut: 'slip', dress: c[1], hairStyle: 'bob', left: 'hip' }],
      ['m', { cut: 'suit', suit: c[3], shirt: IVORY, tie: c[0], trousers: c[3], pocket: c[0], left: 'pocket' }]];
    return [
      ['w', { cut: 'flutter', dress: c[0], hairStyle: 'waves', left: 'hip' }],
      ['m', { cut: 'shirt', shirt: c[2], trousers: IVORY }],
      ['w', { cut: 'tiered', dress: c[1], hairStyle: 'bun', clutch: c[3], right: 'clutch' }],
      ['m', { cut: 'shirt', shirt: c[3], trousers: '#D9CDB6' }]];
  }

  // The four people standing in a row, 440 × 300.
  function figures(code, colours, ink) {
    const c = [0, 1, 2, 3].map((i) => colours[i % colours.length]);
    const xs = [62, 168, 272, 378];
    return people(code, c).map(([kind, o], i) => {
      const look = { ...o, skin: SKIN[i], hair: HAIR[i], beard: i === 1 };
      return `<g transform="translate(${xs[i]} ${i % 2 ? 4 : 0})">${kind === 'w' ? woman(`at${code}${i}`, look, ink) : man(`at${code}${i}`, look, ink)}</g>`;
    }).join('');
  }

  // ───── the wedding party ─────
  // A couple and their bridesmaids and groomsmen in a palette. o = { colours: [hex…], maids, men, groomSuit, ink }
  // Returns the drawing for a row centred on 0, about 120 units tall per 100 wide; height 300.
  const MAID_CUTS = [['oneshoulder', 'bun'], ['column', 'waves'], ['flutter', 'bun'], ['aline', 'waves'], ['tiered', 'bun'], ['slip', 'bob']];
  const MAN_CUTS = ['vest', 'suit', 'vest', 'braces', 'suit', 'vest'];
  function party(o) {
    const c = o.colours.length ? o.colours : ['#E3D2B4'], ink = o.ink || '#3A2A24', maids = Math.max(0, Math.min(6, o.maids | 0)), men = Math.max(0, Math.min(6, o.men | 0));
    const light = c.filter((h) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .3 + ((n >> 8) & 255) * .59 + (n & 255) * .11) > 150; });
    const flowers = [...(light.length ? light : c), '#FBF7EF', '#F4E9DC'];
    const people = [];
    const gap = 50;
    for (let i = 0; i < maids; i++) { const [cut, hairStyle] = MAID_CUTS[i % 6]; people.push({ x: -34 - gap * (maids - i), kind: 'w', o: { cut, hairStyle, dress: c[i % c.length], left: 'posy', right: 'posy', bouquet: flowers, bouquetSize: .62, skin: SKIN[(i + 1) % 4], hair: HAIR[(i + 2) % 4] } }); }
    people.push({ x: -8, kind: 'w', bride: true, o: { cut: 'bridal', hairStyle: 'bun', dress: '#FBF8F2', veil: true, left: 'posy', right: 'posy', bouquet: flowers, bouquetSize: .95, ribbon: c[0], skin: SKIN[0], hair: HAIR[0] } });
    const gs = o.groomSuit || '#2F3139';
    people.push({ x: 50, kind: 'm', o: { cut: 'suit', suit: gs, trousers: gs, shirt: '#FBF7EF', tie: c[0], waistcoat: gs, bout: flowers[0], pocket: '#FBF7EF', left: 'pocket', skin: SKIN[2], hair: HAIR[1] } });
    for (let i = 0; i < men; i++) { const cut = MAN_CUTS[i % 6], col = c[(i + 1) % c.length]; people.push({ x: 50 + gap * (i + 1), kind: 'm', o: { cut, suit: col, trousers: cut === 'suit' ? col : '#D9CDB6', shirt: '#FBF7EF', tie: c[(i + 2) % c.length], waistcoat: col, bout: flowers[0], left: cut === 'suit' ? 'pocket' : 'down', skin: SKIN[(i + 3) % 4], hair: HAIR[(i + 1) % 4], beard: i % 3 === 1 } }); }
    // the outer people first, so the couple stand in front
    const order = people.map((p, i) => [p, i]).sort((a, b) => Math.abs(b[0].x - 16) - Math.abs(a[0].x - 16));
    const body = order.map(([p, i]) => `<g transform="translate(${p.x} ${p.kind === 'm' ? 2 : 0})">${p.kind === 'w' ? woman(`pw${i}`, p.o, ink) : man(`pm${i}`, p.o, ink)}</g>`).join('');
    const left = Math.min(...people.map((p) => p.x)) - (maids ? 46 : 70), right = Math.max(...people.map((p) => p.x)) + 34;
    return { svg: body, left, right, width: right - left, people: people.map((p) => ({ x: p.x, kind: p.kind, bride: Boolean(p.bride) })) };
  }

  // Watercolour: the paint pools and thins, and bleeds a hair past the line. "soft" blurs the shadows.
  const defs = () => `<filter id="wash" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency="0.022 0.012" numOctaves="3" seed="9" result="p"/><feColorMatrix in="p" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.75 1.24" result="pa"/><feComposite in="d" in2="pa" operator="in"/></filter><filter id="soft" x="-30%" y="-10%" width="160%" height="120%"><feGaussianBlur stdDeviation="1.7"/></filter>`;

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

  const api = { PALETTE, CODES, figures, party, defs, picker, colourOf: (id) => (PALETTE.find((p) => p[0] === id) || [])[2], nameOf: (id) => (PALETTE.find((p) => p[0] === id) || [])[1] };
  root.AttireArt = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
