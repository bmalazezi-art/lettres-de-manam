// A wedding party in a colour palette, drawn on a canvas (1080 × 1350, for Instagram, Pinterest and TikTok).
// Used by the Palette Studio (palette.html) and the post series (scripts/make-palette-series.mjs).
//   PaletteArt.draw(canvas, { colours: ['sage', 'gold'], maids: 4, men: 4, groomSuit: 'ivory', names: 'Élise & Henri' })
(function (root) {
  const A = () => root.AttireArt;
  const SUITS = { charcoal: '#2F3139', navy: '#25304A', ivory: '#EDE6D6', sand: '#CDBB9C', sage: '#A9B596', olive: '#6E7A50', bordeaux: '#5A1E29', taupe: '#A99A82' };
  const SUIT_NAMES = { charcoal: 'Charcoal', navy: 'Navy', ivory: 'Ivory', sand: 'Sand', sage: 'Sage', olive: 'Olive', bordeaux: 'Bordeaux', taupe: 'Taupe' };
  const INK = '#4A1C24';
  const W = 1080, H = 1350;

  const title = (ids) => {
    const n = ids.map((id) => A().nameOf(id));
    return n.length > 1 ? n.slice(0, -1).join(', ') + ' & ' + n[n.length - 1] : n[0] || '';
  };
  // the figures as an image (the drawing has no text, so it can be drawn into a canvas)
  function figuresImage(o) {
    const p = A().party({ colours: o.colours.map(A().colourOf), maids: o.maids, men: o.men, groomSuit: SUITS[o.groomSuit] || SUITS.charcoal });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${p.left} -10 ${p.width} 312" width="${Math.round(p.width * 4)}" height="1248"><defs>${A().defs()}</defs>${p.svg}</svg>`;
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => res({ im, p }); im.onerror = rej; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  }
  // the largest size (from the one given) at which the text fits the width
  const fit = (g, text, font, max) => { const m = font.match(/^(.*?)([\d.]+)px(.*)$/); let size = parseFloat(m[2]); while (size > 10) { g.font = `${m[1]}${size}px${m[3]}`; if (g.measureText(text).width <= max) break; size -= 2; } return size; };
  function spaced(g, text, x, y, spacing) { // letter-spaced capitals, centred
    if ('letterSpacing' in g) { g.letterSpacing = spacing + 'px'; g.textAlign = 'center'; g.fillText(text, x + spacing / 2, y); g.letterSpacing = '0px'; return; }
    g.textAlign = 'left';
    const chars = [...text], w = chars.reduce((s, ch) => s + g.measureText(ch).width, 0) + spacing * (chars.length - 1);
    let cx = x - w / 2; chars.forEach((ch) => { g.fillText(ch, cx, y); cx += g.measureText(ch).width + spacing; });
    g.textAlign = 'center';
  }

  async function draw(canvas, o) {
    const ids = (o.colours || []).filter((id) => A().colourOf(id)).slice(0, 5);
    const opts = { ...o, colours: ids.length ? ids : ['sage', 'champagne'] };
    canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d');
    await Promise.all(['400 120px "Pinyon Script"', '600 30px "Cormorant SC"', 'italic 500 34px "Cormorant Garamond"'].map((f) => document.fonts.load(f, 'Aa&')));
    // paper
    g.fillStyle = '#F7F1E5'; g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W * .38, H * .3, 60, W / 2, H / 2, H * .8); glow.addColorStop(0, 'rgba(255,253,247,.85)'); glow.addColorStop(1, 'rgba(222,206,180,.32)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(74,28,36,.42)'; g.lineWidth = 2; g.strokeRect(30, 30, W - 60, H - 60); g.strokeStyle = 'rgba(74,28,36,.22)'; g.lineWidth = 1; g.strokeRect(40, 40, W - 80, H - 80);
    g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    // title: the palette in calligraphy
    const t = opts.title || title(opts.colours);
    const size = fit(g, t, '400 118px "Pinyon Script"', W - 170);
    g.fillText(t, W / 2, 112 + size * .78);
    
    const sub = opts.sub || (opts.names ? `THE WEDDING OF ${opts.names.toUpperCase()}` : 'THE WEDDING PARTY · COLOUR PALETTE');
    fit(g, sub, '600 25px "Cormorant SC"', W - 330);
    spaced(g, sub, W / 2, 112 + size * .78 + 62, 5);
    g.strokeStyle = 'rgba(74,28,36,.55)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(W / 2 - 150, 112 + size * .78 + 92); g.lineTo(W / 2 - 14, 112 + size * .78 + 92); g.moveTo(W / 2 + 14, 112 + size * .78 + 92); g.lineTo(W / 2 + 150, 112 + size * .78 + 92); g.stroke();
    g.save(); g.translate(W / 2, 112 + size * .78 + 92); g.rotate(Math.PI / 4); g.fillRect(-5, -5, 10, 10); g.restore();
    // the party
    const { im, p } = await figuresImage(opts);
    const top = 112 + size * .78 + 120, bottom = 1062, maxH = bottom - top, maxW = W - 110, sc = Math.min(maxW / p.width, maxH / 312), w = p.width * sc, h = 312 * sc;
    g.save(); g.shadowColor = 'rgba(80,50,30,.12)'; g.shadowBlur = 30; g.shadowOffsetY = 14;
    g.drawImage(im, (W - w) / 2, top + (maxH - h) * .62, w, h); g.restore();
    // the swatches, painted
    const n = opts.colours.length, r = n > 4 ? 54 : 62, gap = n > 4 ? 172 : 196, x0 = W / 2 - ((n - 1) * gap) / 2, y = 1150;
    opts.colours.forEach((id, i) => {
      const x = x0 + i * gap, hex = A().colourOf(id);
      g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = hex; g.shadowColor = 'rgba(80,50,30,.2)'; g.shadowBlur = 12; g.shadowOffsetY = 5; g.fill(); g.restore();
      const sh = g.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r); sh.addColorStop(0, 'rgba(255,255,255,.32)'); sh.addColorStop(.6, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(40,20,10,.18)');
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = sh; g.fill(); g.strokeStyle = 'rgba(74,28,36,.25)'; g.lineWidth = 1; g.stroke();
      g.fillStyle = INK; g.font = '600 20px "Cormorant SC"'; spaced(g, A().nameOf(id).toUpperCase(), x, y + r + 34, 2.4);
    });
    g.font = '600 21px "Cormorant SC"'; spaced(g, 'LETTRES DE MANAM', W / 2, H - 62, 7);
    return canvas;
  }

  // Suites whose colours sit well with a palette (best first).
  const MATCH = { sage: ['sage', 'ashcombe', 'belle', 'jardin'], olive: ['oliveraie', 'ashcombe', 'hartwell'], emerald: ['foret', 'kensington'], champagne: ['champagne', 'montvallon', 'signature', 'ivoire'], ivory: ['ivoire', 'valmont', 'signature'], gold: ['hollis', 'oliveraie', 'kensington', 'opera'],
    bordeaux: ['vigna', 'opera', 'ondine', 'valmont', 'cygne'], navy: ['hollis', 'kensington', 'cotedazur', 'cygnes'], dustyblue: ['riva', 'cygnes', 'lys', 'voile'], lavender: ['glicine', 'salon', 'lys', 'cygne', 'ondine'], dustyrose: ['roseantique', 'rose'], terracotta: ['vigna', 'zagara', 'riviera', 'oliveraie'], taupe: ['ivoire', 'champagne', 'montvallon'], butter: ['jardin', 'oliveraie'], charcoal: ['kensington', 'signature'] };
  function suitesFor(ids) {
    const score = {};
    ids.forEach((id, i) => (MATCH[id] || []).forEach((s, j) => { score[s] = (score[s] || 0) + (5 - i) * (4 - j); }));
    return Object.entries(score).sort((a, b) => b[1] - a[1]).map(([s]) => s).slice(0, 3);
  }

  root.PaletteArt = { draw, title, suitesFor, SUITS, SUIT_NAMES };
})(typeof window !== 'undefined' ? window : globalThis);
