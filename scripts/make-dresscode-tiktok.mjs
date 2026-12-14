// TikTok film for the dress code card. 1080 × 1920, 13 seconds, with its own music. No caption boxes.
//   0 – 3 s     paint drops land on an ink sketch of a gown and the colour floods through it
//   3 – 7 s     the outfits change dress code on the beat
//   7 – 13 s    the real printed card changes colour palette, then the camera pulls back to the suite
// The figures are src/attire-art.js and the cards come out of the shop's own print renderer.
//   npm run tiktok:dresscode        FRAMES=0,30,90 renders only those frames, for checking
// Output: social-kit/tiktok/dresscode-film.mp4 (videos are never committed) and dresscode-cover.jpg
import { readFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import puppeteer from 'puppeteer';
import { renderOrder } from '../server/render.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'social-kit', 'tiktok'), tmp = join(out, 'frames', 'dresscode');
const FPS = 30, LEN = 13, ONLY = process.env.FRAMES ? process.env.FRAMES.split(',').map(Number) : null;
rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
const ctx = { window: {} };
vm.runInNewContext(readFileSync(join(root, 'src', 'attire-art.js'), 'utf8'), ctx);
const A = ctx.window.AttireArt, hex = (id) => (id === 'paper' ? '#FBF7EF' : A.colourOf(id));

/* ── pictures ── */
const person = (code, cols, i) => A.figures(code, cols.map(hex), '#3A2A24').split(/(?=<g transform="translate\(\d+ \d+\)">)/)[i].replace(/^<g transform="[^"]+">/, '<g>');
const svg = (inner, vb, w, h) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}"><defs>${A.defs()}</defs>${inner}</svg>`).toString('base64');
const one = (code, cols, i) => svg(person(code, cols, i), '-62 -8 124 308', 640, 1590);
const IMG = {};
for (const c of ['paper', 'bordeaux', 'dustyblue', 'gold', 'emerald']) IMG['gown_' + c] = one('blacktie', ['paper', c, 'navy', 'gold'], 2);
const P4 = (c) => [c, c, c, c];
IMG.m0 = one('blacktie', P4('navy'), 1);
IMG.w1p = one('formal', P4('paper'), 0); IMG.w1 = one('formal', P4('dustyblue'), 0); IMG.m1 = one('formal', ['paper', 'champagne', 'navy', 'dustyblue'], 3);
IMG.w2p = one('cocktail', P4('paper'), 2); IMG.w2 = one('cocktail', P4('bordeaux'), 2); IMG.m2 = one('cocktail', ['paper', 'paper', 'taupe', 'bordeaux'], 1);
IMG.w3p = one('garden', P4('paper'), 0); IMG.w3 = one('garden', P4('lavender'), 0); IMG.m3 = one('garden', ['paper', 'paper', 'gold', 'sage'], 3);
const PALETTES = ['lavender,sage,butter,dustyblue', 'terracotta,champagne,olive,gold', 'dustyblue,navy,champagne,sage'];
const order = { name1: 'Camille', name2: 'Louis', weddingDate: '2027-09-25', weddingTime: '16:00', ceremony: 'Château de Valmont, Île-de-France', reception: 'the Orangery', suiteId: 'valmont', colourId: 'bordeaux', attireCode: 'garden', attireAvoid: 'white', attireNote: 'Flat shoes for the lawn' };
const png = (f) => 'data:image/png;base64,' + readFileSync(f).toString('base64');
for (const [i, attireColours] of PALETTES.entries()) {
  const files = await renderOrder(root, { ...order, attireColours, pieceIds: i ? ['attire'] : ['attire', 'invitation'] }, join(tmp, 'cards' + i), ['png']);
  IMG['card' + i] = png(files.find((f) => f.piece === 'attire').path);
  if (!i) IMG.invite = png(files.find((f) => f.piece === 'invitation').path);
}
IMG.linen = 'data:image/jpeg;base64,' + readFileSync(join(root, 'src', 'real-linen.jpg')).toString('base64');

/* ── the film, drawn on one canvas: frame(t) ── */
const film = (IMGSRC, COL) => {
  const W = 1080, H = 1920, cv = document.querySelector('canvas'), g = cv.getContext('2d'), I = {};
  const INK = '#4A1C24', clamp = (x) => Math.max(0, Math.min(1, x)), k = (t, a, b) => clamp((t - a) / (b - a));
  const out3 = (x) => 1 - (1 - x) ** 3, io = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2), back = (x) => 1 + 2.1 * (x - 1) ** 3 + 1.1 * (x - 1) ** 2, mix = (a, b, x) => a + (b - a) * x;
  const rnd = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = (q) => q * q * (3 - 2 * q), r = (i, j) => rnd(i * 13.7 + j * 71.3); return mix(mix(r(a, b), r(a + 1, b), s(u)), mix(r(a, b + 1), r(a + 1, b + 1), s(u)), s(v)); };
  // wet paint spreading from a point: a map of when each spot gets reached (0 to 1), worked out once
  const MW = 108, MH = 192, maps = {};
  const map = (key, cx, cy, sx, sy) => maps[key] || (maps[key] = Float32Array.from({ length: MW * MH }, (_, i) => { const x = (i % MW) / MW, y = Math.floor(i / MW) / MH; return Math.hypot((x - cx) * sx, (y - cy) * (y > cy ? sy : sy * 1.35)) + (noise(x * 9, y * 15) - 0.5) * 0.24 + (noise(x * 30, y * 6) - 0.5) * 0.1; }));
  const mc = Object.assign(document.createElement('canvas'), { width: MW, height: MH }), mg = mc.getContext('2d'), md = mg.createImageData(MW, MH);
  const lc = Object.assign(document.createElement('canvas'), { width: W, height: H }), lg = lc.getContext('2d');
  // draws `paint()` only where the wet colour has reached
  function flood(m, p, paint) {
    if (p <= 0) return; if (p >= 1) { paint(g); return; }
    for (let i = 0; i < m.length; i++) md.data[i * 4 + 3] = 255 * clamp((p * 1.55 - 0.12 - m[i]) / 0.07);
    mg.putImageData(md, 0, 0);
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'source-over'; lg.clearRect(0, 0, W, H); paint(lg);
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'destination-in'; lg.imageSmoothingQuality = 'high'; lg.drawImage(mc, 0, 0, W, H);
    g.drawImage(lc, 0, 0);
  }
  const fig = (c, key, x, foot, h, rot = 0) => { const w = h * 640 / 1590; c.save(); c.translate(x, foot); c.rotate(rot); c.drawImage(I[key], -w / 2, -h, w, h); c.restore(); };
  const shadow = (x, y, w, a = 0.16) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(70,45,30,${a})`); q.addColorStop(1, 'rgba(70,45,30,0)'); g.save(); g.translate(x, y); g.scale(w, w * 0.085); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
  let grain;
  function paper() {
    g.fillStyle = '#F6F0E4'; g.fillRect(0, 0, W, H);
    const q = g.createRadialGradient(380, 620, 100, 540, 960, 1300); q.addColorStop(0, 'rgba(255,252,244,.75)'); q.addColorStop(1, 'rgba(206,188,158,.34)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
    g.drawImage(grain, 0, 0);
  }
  // calligraphy that writes itself from left to right
  function script(text, y, size, p, a = 1) {
    if (p <= 0 || a <= 0) return;
    g.save(); g.globalAlpha = a; g.font = `${size}px "Pinyon Script"`; g.textAlign = 'center'; const w = g.measureText(text).width + size * 0.9, x0 = W / 2 - w / 2;
    g.beginPath(); g.moveTo(x0, y - size * 1.2); g.lineTo(x0 + w * p + size * 0.3 * p, y - size * 1.2); g.lineTo(x0 + w * p - size * 0.2, y + size * 0.6); g.lineTo(x0, y + size * 0.6); g.clip();
    g.fillStyle = INK; g.fillText(text, W / 2, y); g.restore();
  }
  function drop(x, y, r, col, stretch) {
    g.save(); g.translate(x, y); g.beginPath(); g.moveTo(0, -r * (1.5 + stretch)); g.bezierCurveTo(r * 0.35, -r * 0.9, r, -r * 0.35, r, r * 0.25); g.arc(0, r * 0.25, r, 0, Math.PI); g.bezierCurveTo(-r, -r * 0.35, -r * 0.35, -r * 0.9, 0, -r * (1.5 + stretch)); g.closePath();
    g.shadowColor = 'rgba(60,35,25,.35)'; g.shadowBlur = 40; g.shadowOffsetY = 26; g.fillStyle = col; g.fill(); g.shadowColor = 'transparent';
    const q = g.createRadialGradient(-r * 0.35, -r * 0.1, r * 0.05, 0, r * 0.2, r * 1.25); q.addColorStop(0, 'rgba(255,255,255,.6)'); q.addColorStop(0.35, 'rgba(255,255,255,.06)'); q.addColorStop(1, 'rgba(20,8,8,.34)'); g.fillStyle = q; g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(-r * 0.38, -r * 0.08, r * 0.13, r * 0.24, 0.5, 0, 7); g.fill(); g.restore();
  }
  // little specks thrown out where a drop lands; they dry on the paper and stay
  function splash(t, t0, n, x, y, col, fade) {
    if (t < t0) return;
    for (let i = 0; i < 26; i++) {
      const s = n * 100 + i, an = rnd(s) * Math.PI * 2, d = 150 + rnd(s + 0.3) * 520, p = out3(k(t, t0, t0 + 0.28 + rnd(s + 0.6) * 0.2)), r = 4 + rnd(s + 0.9) ** 3 * 24;
      g.globalAlpha = 0.62 * (1 - fade); g.fillStyle = col; g.beginPath(); g.ellipse(x + Math.cos(an) * d * p, y + Math.sin(an) * d * p * 0.9 + 90 * p * p, r, r * (p < 1 ? 0.62 : 0.92), an, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }
  const DROPS = [[0.45, 'bordeaux', 540, 840], [1.2, 'dustyblue', 610, 1060], [1.85, 'gold', 480, 940], [2.4, 'emerald', 545, 1120]];
  const CODES = [['Black Tie', 3, null, 'm0', null], ['Formal', 4, 'w1', 'm1', 'w1p'], ['Cocktail', 5, 'w2', 'm2', 'w2p'], ['Garden Party', 6, 'w3', 'm3', 'w3p']];

  window.frame = (t) => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    if (t < 7) {
      paper();
      const go = io(k(t, 2.86, 3.3)), leave = io(k(t, 3.86, 4.14));
      // 1. the gown: four drops, then it steps aside for the first couple
      DROPS.forEach(([t0, c, x, y], n) => splash(t, t0, n, x, y, COL[c], k(t, 2.8, 3.2)));
      if (t < 4.2) {
        const breathe = 1 + 0.035 * k(t, 0, 2.86), hit = DROPS.reduce((s, [t0]) => s + (t > t0 ? Math.exp(-(t - t0) * 9) * Math.sin((t - t0) * 34) : 0), 0);
        const h = mix(1480 * breathe, 1230, go), x = mix(540, 360, go) - leave * 1250, foot = mix(1725, 1640, go);
        shadow(x, foot - 14, h * 0.24);
        fig(g, 'gown_paper', x, foot, h, hit * 0.012 - leave * 0.1);
        DROPS.forEach(([t0, c, dx, dy], n) => { if (t >= t0) flood(map('d' + n, dx / W, dy / H, 1.15, 1.25), out3(k(t, t0, t0 + 0.62)) , (cc) => fig(cc, 'gown_' + c, x, foot, h, hit * 0.012 - leave * 0.1)); });
      }
      DROPS.forEach(([t0, c, x, y], n) => { const t1 = t0 - 0.5, p = k(t, t1, t0); if (t >= t1 && t < t0) drop(x, mix(-180, y, n ? p * p : 0.36 + 0.64 * p * p), n ? 74 : 112, COL[c], n ? p * 0.9 : 0.5 + p * 0.5); });
      // 2. each dress code slides in on the beat, gets painted, and slides away
      CODES.forEach(([name, t0, w, m, sketch], i) => {
        if (t < t0 - 0.16 || t > t0 + 1.2) return;
        const inn = back(k(t, t0 - 0.14, t0 + 0.26)), off = i < 3 ? io(k(t, t0 + 0.86, t0 + 1.14)) : 0, fadeOut = i < 3 ? 0 : 0, sway = Math.sin((t - t0) * 5.2) * 0.007, foot = 1640, h = 1230;
        const xm = mix(1500, 735, inn) - off * 1250, xw = mix(1650, 350, back(k(t, t0 - 0.16, t0 + 0.3))) - off * 1250, tilt = (1 - inn) * 0.1 - off * 0.1 + sway;
        shadow(xm, foot - 12, 270); fig(g, m, xm, foot, h, tilt);
        if (w) { shadow(xw, foot - 14, 300); fig(g, sketch, xw, foot, h, tilt - sway * 2); flood(map('c' + i, 0.33, 0.42, 1.2, 1.25), out3(k(t, t0 + 0.16, t0 + 0.66)), (cc) => fig(cc, w, xw, foot, h, tilt - sway * 2)); }
        g.save(); g.translate(-off * 900, 0); script(name, 325, name.length > 10 ? 172 : 206, out3(k(t, t0 + 0.02, t0 + 0.42)), 1 - fadeOut); g.restore();
      });
    } else {
      // 3. the real card: three palettes, then back and back until the whole suite is on the table
      const z = io(k(t, 9.35, 10.7)), drift = k(t, 7, 9.35), end = k(t, 10.7, 13);
      g.fillStyle = '#EADFCC'; g.fillRect(0, 0, W, H);
      g.save(); g.globalCompositeOperation = 'multiply'; const lz = mix(2.5, 1.32, z) - end * 0.03; g.translate(W / 2, H / 2); g.scale(lz, lz); g.drawImage(I.linen, -500, -750, 1000, 1500); g.restore();
      const s = mix(2.3 + drift * 0.06, 1.26, z) + end * 0.02, cx = mix(540, 632, z), cy = mix(960, 1250, z), fx = 250, fy = 350, rot = mix(0, 0.05, z);
      const card = (c, key, dx, dy, r, lift) => { c.save(); c.translate(cx, cy); c.scale(s, s); c.rotate(r); c.translate(dx, dy); if (lift) { c.shadowColor = 'rgba(50,32,18,.42)'; c.shadowBlur = 34 * s; c.shadowOffsetX = 9 * s; c.shadowOffsetY = 15 * s; } c.drawImage(I[key], -fx, -fy, 500, 700); c.restore(); };
      if (z > 0) { g.globalAlpha = 1; { g.save(); g.translate(mix(-700, -202, z), mix(-900, -424, z)); g.filter = 'brightness(1.08) saturate(1.5)'; card(g, 'invite', 0, 0, -0.07, true); g.filter = 'none'; g.restore(); } }
      card(g, 'card0', 0, 0, rot, true);
      [[7.9, 'card1', 0.12], [8.8, 'card2', 0.88]].forEach(([t0, key, x], i) => flood(map('p' + i, x, 0.45, 0.8, 0.9), io(k(t, t0, t0 + 0.62)) , (cc) => card(cc, key, 0, 0, rot, false)));
      const veil = g.createRadialGradient(330, 500, 200, 540, 960, 1350); veil.addColorStop(0, 'rgba(255,250,238,.14)'); veil.addColorStop(1, 'rgba(92,60,34,.15)'); g.fillStyle = veil; g.fillRect(0, 0, W, H);
      script('What will they wear?', 236, 124, io(k(t, 10.75, 11.6)));
      g.globalAlpha = k(t, 11.5, 12); g.fillStyle = INK; g.textAlign = 'center'; g.font = '600 35px "Cormorant SC"'; g.letterSpacing = '12px'; g.fillText('LETTRES DE MANAM', 546, 318); g.letterSpacing = '0px'; g.globalAlpha = 1;
      // the cut from the last couple to the card: a soft flash of paper
      const fl = 1 - k(t, 7, 7.22); if (fl > 0) { g.globalAlpha = fl; paper(); g.globalAlpha = 1; }
    }
  };
  return (async () => {
    await Promise.all(['200px "Pinyon Script"', '600 35px "Cormorant SC"'].map((f) => document.fonts.load(f, 'What will they wear')));
    await Promise.all(Object.entries(IMGSRC).map(async ([n, src]) => { const im = new Image(); im.src = src; await im.decode(); // keep a flat copy, so filters are not redrawn each frame
      const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight }); c.getContext('2d').drawImage(im, 0, 0); I[n] = c; }));
    grain = Object.assign(document.createElement('canvas'), { width: W, height: H }); const gg = grain.getContext('2d'), d = gg.createImageData(W, H);
    for (let i = 0; i < W * H; i++) { const v = rnd(i * 0.731 + 5); d.data[i * 4] = 110; d.data[i * 4 + 1] = 86; d.data[i * 4 + 2] = 62; d.data[i * 4 + 3] = v * 15; } gg.putImageData(d, 0, 0);
  })();
};
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('page:', e.message));
await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
await page.setContent('<!doctype html><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pinyon+Script&family=Cormorant+SC:wght@600&display=swap"><style>body{margin:0}canvas{display:block}</style><canvas width="1080" height="1920"></canvas>', { waitUntil: 'networkidle0' });
await page.evaluate(film, IMG, Object.fromEntries(A.PALETTE.map(([id, , h]) => [id, h])));
const shot = async (n, file, q = 93) => { const b = await page.evaluate((t, q2) => { window.frame(t); return document.querySelector('canvas').toDataURL('image/jpeg', q2); }, n / FPS, q / 100); writeFileSync(file, Buffer.from(b.split(',')[1], 'base64')); };
if (ONLY) { for (const n of ONLY) await shot(n, join(tmp, `${String(n).padStart(4, '0')}.jpg`)); await browser.close(); console.log('frames', ONLY.join(' ')); process.exit(0); }
for (let n = 0; n < FPS * LEN; n++) await shot(n, join(tmp, `${String(n).padStart(4, '0')}.jpg`));
await shot(Math.round(3.75 * FPS), join(out, 'dresscode-cover.jpg'));
await browser.close();

/* ── music: a plucked harp over soft strings, with paint plops and paper swishes on the beat ── */
const SR = 44100, N = SR * LEN, L = new Float32Array(N), R = new Float32Array(N);
let seed = 7; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const add = (t, v, pan = 0) => { const i = Math.round(t); if (i >= 0 && i < N) { L[i] += v * Math.cos((pan + 1) * Math.PI / 4); R[i] += v * Math.sin((pan + 1) * Math.PI / 4); } };
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function pluck(t, m, vol, pan = 0, dur = 2.2) { const n = Math.round(SR / hz(m)), b = Float32Array.from({ length: n }, rand); for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) b[i] = (b[i] + b[(i + 1) % n]) / 2; for (let i = 0; i < dur * SR; i++) { const a = i % n, v = b[a]; b[a] = (v + b[(a + 1) % n]) * 0.4985; add(t * SR + i, v * vol * Math.min(1, (dur * SR - i) / 4000), pan); } }
function pad(t, notes, dur, vol) { for (let i = 0; i < dur * SR; i++) { const s = i / SR, e = Math.min(1, s / 0.5, (dur - s) / 0.6); let v = 0; notes.forEach((m, j) => { v += Math.sin(2 * Math.PI * hz(m) * s * (1 + 0.0009 * j)) + 0.3 * Math.sin(4 * Math.PI * hz(m) * s + j); }); add(t * SR + i, v * vol * e, 0); } }
function plop(t, vol = 0.5) { for (let i = 0, ph = 0; i < 0.2 * SR; i++) { const s = i / SR; ph += 2 * Math.PI * (230 + 850 * Math.exp(-s * 42)) / SR; add(t * SR + i, (Math.sin(ph) * Math.exp(-s * 24) + rand() * 0.25 * Math.exp(-s * 120)) * vol); } }
function swish(t, dur, vol) { let a = 0, b = 0; for (let i = 0; i < dur * SR; i++) { const s = i / (dur * SR); a += (rand() - a) * 0.32; b += (a - b) * 0.06; add(t * SR + i, (a - b) * vol * Math.sin(Math.PI * s) ** 2, s * 1.4 - 0.7); } }
function thump(t, vol) { for (let i = 0, ph = 0; i < 0.32 * SR; i++) { const s = i / SR; ph += 2 * Math.PI * (48 + 70 * Math.exp(-s * 30)) / SR; add(t * SR + i, Math.sin(ph) * Math.exp(-s * 11) * vol); } }
const CH = [[50, 57, 62, 66, 69, 74], [47, 54, 59, 62, 66, 71], [43, 55, 59, 62, 67, 71], [45, 57, 61, 64, 69, 73]]; // D, Bm, G, A
const PAT = [0, 2, 3, 4, 5, 4, 3, 2];
for (let b = 0; b < 12; b += 2) { const c = CH[(b / 2) % 4]; pad(b, [c[0] + 12, c[2], c[3]], 2.4, 0.018); for (let i = 0; i < 8; i++) if (b >= 2 || i % 2 === 0) pluck(b + i * 0.25, c[PAT[i]] + (b >= 3 && i === 4 ? 12 : 0), i === 0 ? 0.5 : 0.32, i % 2 ? 0.35 : -0.35); }
[50, 57, 62, 66, 69, 74, 78, 81].forEach((m, i) => pluck(11.9 + i * 0.045, m, 0.36, i / 5 - 0.7, 1.05)); // last chord, rolled
[0.45, 1.2, 1.85, 2.4].forEach((t, i) => plop(t, 0.6 + i * 0.06)); [7.9, 8.8].forEach((t) => plop(t, 0.4));
[2.9, 3.86, 4.86, 5.86].forEach((t) => swish(t, 0.34, 1.1)); swish(6.9, 0.4, 0.7); swish(9.35, 1.3, 0.8);
for (let b = 3; b < 9.4; b += 0.5) { thump(b, b % 1 ? 0.2 : 0.5); if (b % 1) swish(b, 0.07, 0.55); } thump(10.7, 0.55);
let peak = 0; for (let i = 0; i < N; i++) { const f = Math.min(1, (N - i) / (0.5 * SR)); L[i] = Math.tanh(L[i] * 0.95) * f; R[i] = Math.tanh(R[i] * 0.95) * f; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const wav = Buffer.alloc(44 + N * 4); wav.write('RIFF', 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { wav.writeInt16LE((L[i] / peak) * 29000, 44 + i * 4); wav.writeInt16LE((R[i] / peak) * 29000, 46 + i * 4); }
writeFileSync(join(tmp, 'music.wav'), wav);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(tmp, '%04d.jpg'), '-i', join(tmp, 'music.wav'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-vf', 'format=yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', join(out, 'dresscode-film.mp4')]);
rmSync(tmp, { recursive: true, force: true });
console.log('Made social-kit/tiktok/dresscode-film.mp4 and dresscode-cover.jpg');
