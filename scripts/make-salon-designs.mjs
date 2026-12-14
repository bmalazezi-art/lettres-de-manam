// Makes six suites in designs/, from the moody colour boards and the swans:
//   Montvallon (espresso & champagne, fine branches)   Ondine (wavy ivory card on a coloured wavy layer)
//   Riva (cool blue on a burgundy border)               Les Cygnes (two swans, necks in a heart)
//   Le Cygne (one swan in a pearl-dot cameo)          Le Salon (periwinkle & plum hydrangeas, velvet or silver)
// Each: Invitation, Details, RSVP and a photographed Flatlay. Colours come from src/catalog.js.
//   node scripts/make-salon-designs.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const f = (n) => Math.round(n * 10) / 10;
const CAPS = "'Cormorant SC', 'Cormorant Garamond', Georgia, serif", SERIF = "'Cormorant Garamond', Georgia, serif", PIN = "'Pinyon Script', cursive";
const FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pinyon+Script&amp;family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&amp;family=Cormorant+SC:wght@500;600&amp;family=Bodoni+Moda:ital,wght@0,400;0,500;1,400&amp;display=swap">';
const T = (x, y, t, size, fam, extra = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-family="${fam}" font-size="${size}" fill="{{ink}}" ${extra}>${t}</text>`;
const SP = (y, t, size, sp, c = 250) => T(c, y, t, size, CAPS, `letter-spacing="${sp}" font-weight="600"`);
const L = (d, ink, w = .7, op = 1) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-opacity="${op}" stroke-linecap="round" stroke-linejoin="round"></path>`;
const rep = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const close = (h) => h.replace(/<(\w+)([^<>]*?)\/>/g, '<$1$2></$1>');

function write(name, title, w, h, inner, props, html = false) {
  const p = {};
  for (const [k, v] of Object.entries(props)) p[k] = { editor: /^#/.test(v) ? 'color' : 'text', default: v };
  p.$preview = { width: w, height: h };
  const json = JSON.stringify(p).replace(/&/g, '&amp;').replace(/'/g, '&#39;');
  const body = html ? inner : `<div style="width:${w}px;height:${h}px;position:relative"><svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" style="position:absolute;inset:0">${inner}</svg></div>`;
  writeFileSync(join(root, 'designs', name + '.dc.html'), `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<title>${title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
${FONTS}
<style>body{margin:0}</style>
</helmet>
${close(body)}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${json}'>
class Component extends DCLogic {}
</script>
</body>
</html>
`);
}

/* ───── drawings ───── */
function tube(pts, widths) {
  const sm = []; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]; for (let k = 0; k < 8; k++) { const t = k / 8, t2 = t * t, t3 = t2 * t, c = (a) => .5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3); sm.push([c(0), c(1), widths[i] + (widths[i + 1] - widths[i]) * t]); } }
  const l = pts.length - 1; sm.push([pts[l][0], pts[l][1], widths[l]]);
  const A = [], B = []; sm.forEach((q, i) => { const a = sm[Math.max(0, i - 1)], b = sm[Math.min(sm.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1; A.push(`${f(q[0] - dy / n * q[2] / 2)} ${f(q[1] + dx / n * q[2] / 2)}`); B.push(`${f(q[0] + dy / n * q[2] / 2)} ${f(q[1] - dx / n * q[2] / 2)}`); });
  return `M${A.join('L')}L${B.reverse().join('L')}Z`;
}
// a swan, facing right, waterline at 0
function swan(ink, fill, z = 1) {
  const body = 'M-96-34C-86-22-80-12-74-6C-64 4-40 9-6 9C24 9 42 3 47-8C51-18 47-27 38-29C26-41 2-51-24-49C-52-47-74-40-96-34Z';
  const wing = 'M-70-34C-62-62-28-76 4-68C24-63 33-51 29-41C15-46 1-44-11-39C-29-33-48-30-70-34Z';
  const neck = tube([[36, -24], [35, -50], [26, -80], [21, -106], [27, -126], [42, -135], [50, -133]], [16, 11, 8.6, 7.6, 7.6, 8.6, 9]);
  const head = 'M44-132C50-138 60-138 64-132C66-129 66-125 63-122C58-120 50-121 46-124Z';
  const beak = 'M62-131C70-129 78-125 84-121C77-121 69-121 62-123Z';
  return `<g transform="scale(${z})"><path d="${body}${neck}${head}" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"></path><path d="${body}" fill="${fill}"></path><path d="${neck}" fill="${fill}"></path><path d="${head}" fill="${fill}"></path>
<path d="${wing}" fill="${fill}" stroke="${ink}" stroke-width=".9"></path>${L(rep(7, (i) => `M${-64 + i * 13} ${f(-33 + Math.abs(i - 3) * .6)}q5 6 12 3`), ink, .7, .85)}${L('M-52-48C-30-62 -2-66 20-58M-40-56C-18-66 4-68 22-63M-60-40C-40-54-14-58 10-54', ink, .5, .65)}
<path d="${beak}" fill="${fill}" stroke="${ink}" stroke-width=".9" stroke-linejoin="round"></path><path d="M60-132C63-131 64-127 61-124C58-125 57-129 60-132Z" fill="${ink}"></path><circle cx="57" cy="-129.5" r="1" fill="${ink}"></circle>
${L('M-90-30C-82-22-76-16-70-11M-92-33C-86-28-82-25-77-22', ink, .55, .7)}${L('M-40 1C-14 4 14 3 34-2', ink, .5, .5)}</g>`;
}
const ripples = (ink, w = 1) => L('M-150 8C-100 4-40 12 0 8C40 4 100 12 150 8M-118 20C-70 16-30 22 0 19C34 16 76 22 116 18M-80 31C-46 28-20 33 0 30C24 28 50 32 80 29', ink, .7 * w, .7);
function sprig(ink, len = 150, w = .9) {
  let s = L(`M0 0C${len * .25} ${-len * .08} ${len * .6} ${-len * .3} ${len} ${-len * .55}`, ink, w);
  for (let i = 1; i < 9; i++) { const t = i / 9, x = len * t, y = -len * .55 * t ** 1.35, a = -30 - t * 20, sz = 15 - t * 7;
    for (const side of [-1, 1]) s += `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(a + side * 52)})" d="M0 0C${f(sz * .3)} ${f(-sz * .32)} ${f(sz * .7)} ${f(-sz * .3)} ${f(sz)} 0C${f(sz * .7)} ${f(sz * .3)} ${f(sz * .3)} ${f(sz * .32)} 0 0Z" fill="none" stroke="${ink}" stroke-width="${f(w * .85)}"></path>`; }
  [[.35, -12], [.62, 14], [.86, -10]].forEach(([t, o]) => { const x = len * t, y = -len * .55 * t ** 1.35; s += L(`M${f(x)} ${f(y)}q${o * .3} -12 ${o} -20`, ink, w * .7) + `<circle cx="${f(x + o)}" cy="${f(y - 21)}" r="2.6" fill="none" stroke="${ink}" stroke-width="${f(w * .8)}"></circle>`; });
  return s;
}
function wavy(x, y, w, h, amp, n, m) { let d = `M${x} ${y}`; const sx = w / n, sy = h / m;
  for (let i = 0; i < n; i++) d += `q${f(sx / 2)} ${-amp} ${f(sx)} 0`; for (let i = 0; i < m; i++) d += `q${amp} ${f(sy / 2)} 0 ${f(sy)}`; for (let i = 0; i < n; i++) d += `q${f(-sx / 2)} ${amp} ${f(-sx)} 0`; for (let i = 0; i < m; i++) d += `q${-amp} ${f(-sy / 2)} 0 ${f(-sy)}`; return d + 'Z'; }
const cameo = (cx, cy, rx, ry, ink, fill, id) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${ink}" stroke-width="1.1"></ellipse><ellipse cx="${cx}" cy="${cy}" rx="${rx - 8}" ry="${ry - 8}" fill="none" stroke="${ink}" stroke-width=".5"></ellipse>` +
  rep(46, (i) => { const a = i / 46 * Math.PI * 2; return `<circle cx="${f(cx + Math.cos(a) * (rx - 4))}" cy="${f(cy + Math.sin(a) * (ry - 4))}" r="1.5" fill="${ink}"></circle>`; }) +
  `<clipPath id="${id}"><ellipse cx="${cx}" cy="${cy}" rx="${rx - 10}" ry="${ry - 10}"></ellipse></clipPath><g clip-path="url(#${id})"><g transform="translate(${cx + 6} ${cy + ry * .62}) scale(${f(rx / 112)})">${swan(ink, fill)}${ripples(ink, 1.1)}</g></g>`;

/* ───── Le Salon: periwinkle & plum hydrangeas, alliums, orchids and hanging amaranthus ───── */
// Each floret is one shared petal shape (<use>), so a full bank of flowers stays light.
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)))); return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''); };
let fseed = 1; const fr = () => { fseed = (fseed * 16807) % 2147483647; return fseed / 2147483647; };
const FLORET = '<path id="sl-fl" d="M0 0C-2.2-1.2-2-4.4 0-4.8C2-4.4 2.2-1.2 0 0C1.2 2.2 4.4 2 4.8 0C4.4-2 1.2-2.2 0 0C2.2 1.2 2 4.4 0 4.8C-2 4.4-2.2 1.2 0 0C-1.2-2.2-4.4-2-4.8 0C-4.4 2-1.2 2.2 0 0Z" stroke-width=".3"></path>';
let gid = 0;
function hydrangea(x, y, r, col) {
  const id = 'slh' + (gid++);
  let s = `<radialGradient id="${id}" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="${shade(col, .15)}"></stop><stop offset=".7" stop-color="${shade(col, -.3)}"></stop><stop offset="1" stop-color="${shade(col, -.55)}"></stop></radialGradient><circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 1.02)}" fill="url(#${id})"></circle>`;
  const pts = []; for (let i = 0; i < r * 1.25; i++) { const a = fr() * 6.283, q = Math.sqrt(fr()) * r * .92; pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); }
  pts.sort((p, q) => (p[1] - p[0] * .3) - (q[1] - q[0] * .3));
  for (const [px, py] of pts) { const lit = (-(px - x) * .7 - (py - y)) / r, c = shade(col, lit > 0 ? lit * .38 : lit * .42);
    s += `<use href="#sl-fl" transform="translate(${f(px)} ${f(py)}) rotate(${Math.round(fr() * 90)}) scale(${f(1.25 + fr() * .55)})" fill="${c}" stroke="${shade(c, -.28)}"></use>`; }
  return s;
}
function amaranthus(x, y, len, col, sway) {
  let s = '';
  for (let k = 0; k < 2; k++) { const steps = Math.round(len / 4.2), bend = sway * 9 + (fr() - .5) * 8;
    for (let i = 0; i < steps; i++) { const t = i / steps, w = 3 * (1 - t * .75) + .6;
      s += `<circle cx="${f(x + (k - .5) * 7 + Math.sin(t * 3.1) * bend * t + (i % 2 ? w * .5 : -w * .5))}" cy="${f(y + i * 4.2)}" r="${f(w)}" fill="${shade(col, (fr() - .55) * .4)}"></circle>`; } }
  return s;
}
function allium(x, y, r, col, stemTo) {
  let s = `<path d="M${x} ${y}C${x + 6} ${(y + stemTo) / 2} ${x - 4} ${stemTo - 40} ${x + 2} ${stemTo}" stroke="#3c4a32" stroke-width="2" fill="none"></path>`;
  for (let i = 0; i < 46; i++) { const a = fr() * 6.283, q = Math.sqrt(fr()) * r, px = x + Math.cos(a) * q, py = y + Math.sin(a) * q; s += `<circle cx="${f(px)}" cy="${f(py)}" r="${f(1.8 + fr() * 1.2)}" fill="${shade(col, (-(px - x) - (py - y)) / r * .3)}"></circle>`; }
  return s;
}
function orchid(x, y, z, col, rot) {
  const pet = (a, l, w, c) => `<ellipse transform="rotate(${a}) translate(0 ${-l / 2})" rx="${w}" ry="${l / 2}" fill="${c}"></ellipse>`;
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(z)})">${pet(0, 22, 6, shade(col, .1))}${pet(125, 22, 6, shade(col, .05))}${pet(235, 22, 6, shade(col, .05))}${pet(62, 20, 10, shade(col, .2))}${pet(-62, 20, 10, shade(col, .2))}<path d="M-5 2C-6 10 6 10 5 2C3 6-3 6-5 2Z" fill="${shade(col, -.35)}"></path><circle r="2.4" fill="#F4E9DE"></circle></g>`;
}
const leafDark = (x, y, a, l) => `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})" d="M0 0C${f(l * .3)} ${f(-l * .3)} ${f(l * .75)} ${f(-l * .28)} ${f(l)} 0C${f(l * .75)} ${f(l * .28)} ${f(l * .3)} ${f(l * .3)} 0 0Z" fill="#3c4a32"></path>`;
const PLUMS = ['#6B2C6E', '#8E3C86', '#A55AA6', '#7C4A9E', '#9A86C9', '#5B2350', '#B07AB8'];
function bouquet(x, y, w, h, seed, hangTo = 0) {
  fseed = seed; let s = '';
  for (let i = 0; i < 8; i++) s += leafDark(x + fr() * w, y + h * .3 + fr() * h * .6, fr() * 360, 26 + fr() * 14);
  const blooms = []; for (let i = 0; i < 9; i++) blooms.push([x + fr() * w, y + h * .25 + fr() * h * .7, 26 + fr() * 22, PLUMS[Math.floor(fr() * PLUMS.length)]]);
  blooms.sort((a, b) => a[1] - b[1]).forEach(([bx, by, r, c]) => { s += hydrangea(bx, by, r, c); });
  if (hangTo) for (let i = 0; i < 4; i++) { const sy = y + h * .45; s += amaranthus(x + w * (.15 + fr() * .7), sy, Math.min(90 + fr() * 120, hangTo - sy), fr() < .5 ? '#6E2A3C' : '#8E5A9C', fr() - .5); }
  for (let i = 0; i < 3; i++) s += orchid(x + fr() * w, y + h * .3 + fr() * h * .5, .9 + fr() * .3, fr() < .5 ? '#7C4A9E' : '#9C4E95', fr() * 40 - 20);
  return s;
}
// the two backgrounds: aubergine velvet drapes, or silver-grey draped linen
const drapes = (w, h) => `<g display="{{velvetShow}}"><linearGradient id="sl-dr" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".25"></stop><stop offset=".5" stop-color="#7a2c63" stop-opacity=".14"></stop><stop offset="1" stop-color="#000" stop-opacity=".3"></stop></linearGradient>${rep(Math.ceil(w / 50), (i) => `<rect x="${i * 50}" width="50" height="${h}" fill="url(#sl-dr)"></rect>`)}</g>` +
  `<g display="{{silverShow}}">${rep(Math.ceil(w / 62), (i) => `<path d="M${30 + i * 62} 0C${44 + i * 62} ${h * .3} ${18 + i * 62} ${h * .6} ${36 + i * 62} ${h}" stroke="#fff" stroke-opacity=".16" stroke-width="18" fill="none"></path><path d="M${58 + i * 62} 0C${70 + i * 62} ${h * .3} ${46 + i * 62} ${h * .6} ${62 + i * 62} ${h}" stroke="#5d5566" stroke-opacity=".05" stroke-width="14" fill="none"></path>`)}</g>`;
// flowers by card size: rising from the bottom on velvet, hanging from the top on silver
function salonFlowersVector(w, h) {
  const k = w / 500;
  if (h > 600) return `<defs>${FLORET}</defs><g display="{{velvetShow}}">${allium(70, 448, 17, '#A884C4', 600) + allium(116, 486, 13, '#8E5A9C', 620) + allium(410, 462, 15, '#B07AB8', 610) + allium(446, 500, 11, '#7C4A9E', 630)}${bouquet(-26, 520, 190, 150, 7, h)}${bouquet(336, 505, 190, 165, 21, h)}${bouquet(150, 590, 200, 100, 44)}</g>` +
    `<g display="{{silverShow}}">${bouquet(-30, -30, 210, 170, 12, 300)}${bouquet(320, -20, 210, 160, 33, 300)}${allium(212, 72, 14, '#A884C4', -10)}${allium(300, 96, 11, '#8E5A9C', -10)}</g>`;
  if (h > 400) return `<defs>${FLORET}</defs><g display="{{velvetShow}}" transform="scale(${f(k * .62)})">${bouquet(-50, 975, 200, 110, 7)}${bouquet(670, 965, 200, 120, 21)}</g><g display="{{silverShow}}" transform="scale(${f(k * .62)})">${bouquet(-50, -60, 210, 140, 12)}${bouquet(670, -60, 210, 140, 33)}</g>`;
  return `<defs>${FLORET}</defs><g display="{{velvetShow}}" transform="translate(${w - 64} ${h - 50}) scale(.32)">${bouquet(0, 0, 220, 150, 21)}</g><g display="{{silverShow}}" transform="translate(-14 -20) scale(.32)">${bouquet(0, 0, 220, 150, 12)}</g>`;
}

// On the cards the flowers are pictures (drawn once, below, at print sharpness), so pages stay light.
const FLOWER_JOBS = [];
function salonFlowers(w, h) {
  const tag = h > 600 ? 'invitation' : h > 400 ? 'details' : 'reply';
  if (!FLOWER_JOBS.some((j) => j.tag === tag)) FLOWER_JOBS.push({ tag, w, h });
  return ['velvet', 'silver'].map((look) => `<g display="{{${look}Show}}"><image href="salon-flowers-${tag}-${look}.webp" width="${w}" height="${h}" preserveAspectRatio="none"></image></g>`).join('');
}

/* ───── the five suites: how each card is framed ───── */
// background (behind everything), frame (on top), ink colour hole
const STYLES = {
  Montvallon: { bg: (w, h) => `<rect width="${w}" height="${h}" fill="{{paper}}"></rect>`, frame: (w, h, m = 26) => `<rect x="${m}" y="${m}" width="${w - 2 * m}" height="${h - 2 * m}" fill="none" stroke="{{ink}}" stroke-width=".9" stroke-opacity=".8"></rect>` },
  Ondine: { bg: (w, h) => `<rect width="${w}" height="${h}" fill="{{back}}"></rect><path d="${wavy(10, 10, w - 20, h - 20, 8, Math.round(w / 32), Math.round(h / 32))}" fill="{{paper}}"></path>`, frame: (w, h) => L(wavy(32, 32, w - 64, h - 64, 6, Math.round(w / 32), Math.round(h / 32)), '{{ink}}', .8, .7) },
  Riva: { bg: (w, h) => `<rect width="${w}" height="${h}" fill="{{border}}"></rect><rect x="12" y="12" width="${w - 24}" height="${h - 24}" fill="{{card}}"></rect>`, frame: (w, h) => `<rect x="34" y="34" width="${w - 68}" height="${h - 68}" fill="none" stroke="{{ink}}" stroke-width="1" stroke-opacity=".85"></rect><rect x="40" y="40" width="${w - 80}" height="${h - 80}" fill="none" stroke="{{ink}}" stroke-width=".5" stroke-opacity=".6"></rect>` },
  Cygnes: { bg: (w, h) => `<rect width="${w}" height="${h}" fill="{{paper}}"></rect>`, frame: (w, h) => `<rect x="22" y="22" width="${w - 44}" height="${h - 44}" fill="none" stroke="{{ink}}" stroke-width=".9"></rect><rect x="28" y="28" width="${w - 56}" height="${h - 56}" fill="none" stroke="{{ink}}" stroke-width=".45" stroke-opacity=".7"></rect>` },
  Salon: { bg: (w, h) => `<rect width="${w}" height="${h}" fill="{{paper}}"></rect>${drapes(w, h)}`, frame: (w, h) => salonFlowers(w, h) },
  Cygne: { bg: (w, h) => `<rect width="${w}" height="${h}" fill="{{back}}"></rect><g display="{{wavyShow}}"><path d="${wavy(12, 12, w - 24, h - 24, 8, Math.round(w / 32), Math.round(h / 32))}" fill="{{paper}}"></path></g><g display="{{plainShow}}"><rect width="${w}" height="${h}" fill="{{paper}}"></rect></g>`,
    frame: (w, h) => `<g display="{{wavyShow}}">${L(wavy(32, 32, w - 64, h - 64, 6, Math.round(w / 32), Math.round(h / 32)), '{{ink}}', .8, .7)}</g><g display="{{plainShow}}"><rect x="20" y="20" width="${w - 40}" height="${h - 40}" fill="none" stroke="{{ink}}" stroke-width=".8"></rect></g>` }
};
const COLOURS = {
  Montvallon: { paper: '#3B2821', ink: '#E6D2B0' },
  Ondine: { back: '#5A1E29', paper: '#FAF3E8', ink: '#4A1C24' },
  Riva: { border: '#5A1E29', card: '#6E8DB0', ink: '#F6F0E4' },
  Cygnes: { paper: '#F8F3EA', ink: '#3E5C84' },
  Salon: { paper: '#2A0E25', ink: '#F4EEF2', soft: '#C9C3CF', velvetShow: 'inline', silverShow: 'none' },
  Cygne: { back: '#F3EBDD', paper: '#F3EBDD', ink: '#5A1E29', wavyShow: 'none', plainShow: 'inline' }
};
const WORDS = { name1: 'Clémence', name2: 'Arthur', name1Size: '72', name2Size: '72', dateCaps: 'SATURDAY THE NINETEENTH OF JUNE', dateSize: '11.4', yearTime: 'TWO THOUSAND AND TWENTY-SEVEN · AT FOUR O’CLOCK', yearSize: '9.6', venue: 'Château de Montvallon', venueSize: '22', town: 'PROVENCE', evening: 'dinner & dancing to follow', headTop: 'TOGETHER WITH THEIR FAMILIES', request: 'request the pleasure of your company' };

/* ───── invitations ───── */
const BODONI = "'Bodoni Moda', 'Cormorant Garamond', Georgia, serif";
const SPS = (y, fill) => `<text x="250" y="${y}" text-anchor="middle" font-family="${CAPS}" font-size="10.5" fill="${fill}" letter-spacing="3.4" font-weight="600">{{headTop}}</text>`;
const BOD3 = (a, b, c) => T(250, a, '{{name1Caps}}', '{{name1CapsSize}}', BODONI, 'letter-spacing="3"') + T(250, b, '{{andWord}}', 30, BODONI, 'font-style="italic"') + T(250, c, '{{name2Caps}}', '{{name2CapsSize}}', BODONI, 'letter-spacing="3"');

const INV = {
  Montvallon: () => `<g transform="translate(44 150) rotate(-8) scale(.9)">${sprig('{{ink}}', 168)}</g><g transform="translate(456 600) rotate(172) scale(.9)">${sprig('{{ink}}', 168)}</g>
${T(250, 222, '{{name1Caps}}', '{{name1CapsSize}}', CAPS, 'letter-spacing="9" font-weight="500"')}${T(250, 262, '{{andWord}}', 26, SERIF, 'font-style="italic"')}${T(250, 310, '{{name2Caps}}', '{{name2CapsSize}}', CAPS, 'letter-spacing="9" font-weight="500"')}
${T(250, 368, '{{inviteLine}}', 18.5, SERIF, 'font-style="italic"')}${SP(412, '{{dateCaps}}', '{{dateSize}}', 2.6)}${SP(432, '{{yearTime}}', '{{yearSize}}', 1.8)}${T(250, 478, '{{venue}}', '{{venueSize}}', SERIF, 'font-weight="500"')}${SP(502, '{{town}}', 10, 4)}${T(250, 560, '{{evening}}', 16, SERIF, 'font-style="italic"')}`,
  Ondine: () => `${T(226, 112, '{{i1}}', 64, PIN)}<path d="M250 72V132" stroke="{{ink}}" stroke-width=".8"></path>${T(270, 132, '{{i2}}', 64, PIN)}
${SP(196, '{{headTop}}', 10.5, 3.2)}${T(250, 276, '{{name1}}', '{{name1Size}}', PIN)}${T(250, 312, '&amp;', 30, PIN)}${T(250, 380, '{{name2}}', '{{name2Size}}', PIN)}${T(250, 424, '{{request}}', 18, SERIF, 'font-style="italic"')}
${SP(466, '{{dateCaps}}', '{{dateSize}}', 2.2)}${SP(486, '{{yearTime}}', '{{yearSize}}', 1.8)}${T(250, 528, '{{venue}}', '{{venueSize}}', SERIF, 'font-weight="500"')}${SP(552, '{{town}}', 10, 4)}${T(250, 604, '{{evening}}', 16, SERIF, 'font-style="italic"')}`,
  Riva: () => `${SP(126, '{{kicker}}', 11, 4)}${T(250, 230, '{{name1}}', '{{name1Size}}', PIN)}${T(250, 278, '&amp;', 40, PIN)}${T(250, 362, '{{name2}}', '{{name2Size}}', PIN)}${T(250, 420, '{{dateLine}}', '{{dateLineSize}}', SERIF, 'font-style="italic"')}
${SP(450, '{{yearWords}}', 11, 3)}${SP(470, '{{timeCaps}}', 11, 3)}${T(250, 522, '{{venue}}', '{{venueSize}}', SERIF, 'font-weight="500"')}${SP(548, '{{town}}', 10.5, 4)}${T(250, 606, '{{evening}}', 16.5, SERIF, 'font-style="italic"')}`,
  Cygnes: () => `<g transform="translate(250 318)"><g transform="translate(-95 0)">${swan('{{ink}}', '{{paper}}', 1.12)}</g><g transform="translate(95 0) scale(-1 1)">${swan('{{ink}}', '{{paper}}', 1.12)}</g><g transform="scale(1.4 1)">${ripples('{{ink}}')}</g></g>
${SP(92, '{{kicker}}', 10.5, 5)}${T(250, 416, '{{name1}}', '{{name1Size}}', PIN)}${T(250, 448, '&amp;', 28, PIN)}${T(250, 508, '{{name2}}', '{{name2Size}}', PIN)}${T(250, 548, '{{request}}', 15, SERIF, 'font-style="italic"')}
${SP(584, '{{dateCaps}}', '{{dateSize}}', 2.2)}${T(250, 624, '{{venue}}', '{{venueSize}}', SERIF, 'font-weight="500"')}${SP(646, '{{town}}', 9.6, 4)}`,
  Salon: () => `<g display="{{velvetShow}}">${SPS(104, '{{soft}}')}${BOD3(176, 214, 262)}${T(250, 306, '{{request}}', 17.5, SERIF, 'font-style="italic" fill="{{soft}}"')}${SP(344, '{{dateCaps}}', '{{dateSize}}', 2.2)}${T(250, 384, '{{venue}}', '{{venueSize}}', SERIF, 'font-weight="500"')}${SP(408, '{{evCaps}}', 9.8, 3.4)}</g>
<g display="{{silverShow}}">${SPS(330, '{{ink}}')}${BOD3(398, 436, 484)}${T(250, 528, '{{request}}', 17.5, SERIF, 'font-style="italic"')}${SP(566, '{{dateCaps}}', '{{dateSize}}', 2.2)}${T(250, 606, '{{venue}}', '{{venueSize}}', SERIF, 'font-weight="500"')}${SP(630, '{{evCaps}}', 9.8, 3.4)}</g>`,
  Cygne: () => `${cameo(250, 212, 120, 140, '{{ink}}', '{{paper}}', 'cyg')}
${SP(404, '{{headTop}}', 10.4, 3.2)}${T(250, 470, '{{name1}}', '{{name1Size}}', PIN)}${T(250, 500, '&amp;', 27, PIN)}${T(250, 556, '{{name2}}', '{{name2Size}}', PIN)}${SP(594, '{{dateCaps}}', '{{dateSize}}', 2.4)}${T(250, 624, '{{venue}}', '{{venueSize}}', SERIF, 'font-weight="500"')}${T(250, 646, '{{evening}}', 15, SERIF, 'font-style="italic"')}`
};
const INV_WORDS = {
  Montvallon: { name1Caps: 'CLÉMENCE', name2Caps: 'ARTHUR', name1CapsSize: '34', name2CapsSize: '34', andWord: 'and', inviteLine: 'invite you to their wedding', dateSize: '11', yearSize: '9.6' },
  Ondine: { i1: 'C', i2: 'A', dateCaps: 'SATURDAY THE NINETEENTH OF JUNE', yearTime: 'TWO THOUSAND AND TWENTY-SEVEN · AT FOUR O’CLOCK', evening: 'reception to follow' },
  Riva: { kicker: 'WE ARE GETTING MARRIED', name1: 'Inès', name2: 'Gabriel', name1Size: '88', name2Size: '88', dateLine: 'Saturday, the eleventh of September', dateLineSize: '20', yearWords: 'TWO THOUSAND AND TWENTY-SEVEN', timeCaps: 'AT HALF PAST FIVE', venue: 'Villa Lumière', venueSize: '24', town: 'LAKE COMO', evening: 'dinner beneath the stars' },
  Cygnes: { kicker: 'LE LAC DES CYGNES', name1: 'Odile', name2: 'Siegfried', name1Size: '64', name2Size: '64', request: 'together with their families, invite you to their wedding', dateCaps: 'SATURDAY 4 SEPTEMBER 2027 · AT FIVE', dateSize: '11', venue: 'Château de Chantilly', venueSize: '21', town: 'ÎLE-DE-FRANCE' },
  Salon: { name1Caps: 'AURÉLIE', name2Caps: 'VICTOR', name1CapsSize: '46', name2CapsSize: '46', andWord: '&', dateCaps: 'SATURDAY 9 OCTOBER 2027 · SEVEN O’CLOCK', dateSize: '10.8', venue: 'Le Grand Salon, Paris', venueSize: '21', evCaps: 'DINNER & DANCING' },
  Cygne: { name1: 'Margaux', name2: 'Théodore', name1Size: '62', name2Size: '62', dateCaps: 'SATURDAY 18 SEPTEMBER 2027', dateSize: '11', venue: 'Hôtel de Crillon, Paris', venueSize: '19', evening: 'at five o’clock' }
};
for (const [name, draw] of Object.entries(INV)) {
  const st = STYLES[name], w = 500, h = 700;
  write(`${name}-Invitation`, `${name} invitation`, w, h, st.bg(w, h) + st.frame(w, h) + draw(), { ...COLOURS[name], ...WORDS, ...INV_WORDS[name] });
}

/* ───── details and reply cards, in each suite's frame ───── */
const ORN = {
  Montvallon: (c, y) => `<g transform="translate(${c - 60} ${y + 10}) rotate(-10) scale(.55)">${sprig('{{ink}}', 210)}</g>`,
  Ondine: (c, y) => `${T(c - 12, y + 4, '{{i1}}', 40, PIN)}<path d="M${c} ${y - 22}V${y + 14}" stroke="{{ink}}" stroke-width=".7"></path>${T(c + 12, y + 16, '{{i2}}', 40, PIN)}`,
  Riva: (c, y) => `<path d="M${c - 40} ${y}H${c - 6}M${c + 6} ${y}H${c + 40}" stroke="{{ink}}" stroke-width=".8"></path><path d="M${c} ${y - 4}L${c + 4} ${y}L${c} ${y + 4}L${c - 4} ${y}Z" fill="{{ink}}"></path>`,
  Cygnes: (c, y) => `<g transform="translate(${c} ${y + 26}) scale(.42)"><g transform="translate(-95 0)">${swan('{{ink}}', '{{paper}}', 1.1)}</g><g transform="translate(95 0) scale(-1 1)">${swan('{{ink}}', '{{paper}}', 1.1)}</g></g>`,
  Salon: () => '',
  Cygne: (c, y) => `<g transform="translate(${c + 4} ${y + 22}) scale(.4)">${swan('{{ink}}', '{{paper}}')}</g>`
};
for (const name of Object.keys(INV)) {
  const st = STYLES[name], dw = 420, dh = 560, dc = dw / 2;
  const sec = (y, i) => `${SP(y, `{{d${i}l}}`, 10.5, 3, dc)}${T(dc, y + 24, `{{d${i}t}}`, `{{d${i}s}}`, SERIF, 'font-style="italic"')}`;
  write(`${name}-Details`, `${name} details card`, dw, dh, st.bg(dw, dh) + st.frame(dw, dh) + ORN[name](dc, 88) + `${T(dc, 168, 'Details', 46, PIN)}${sec(226, 1)}${sec(310, 2)}${sec(394, 3)}${sec(470, 4)}`,
    { ...COLOURS[name], ...(INV_WORDS[name].i1 ? { i1: 'C', i2: 'A' } : {}), d1l: 'DRESS CODE', d1t: 'Black tie', d1s: '17', d2l: 'WHERE TO STAY', d2t: 'Rooms are held nearby', d2s: '17', d3l: 'TRAVEL', d3t: 'A coach leaves the station at three', d3s: '17', d4l: 'R.S.V.P.', d4t: 'Kindly reply by the first of May', d4s: '17' });
  const rw = 420, rh = 300, rc = rw / 2;
  write(`${name}-RSVP`, `${name} reply card`, rw, rh, st.bg(rw, rh) + st.frame(rw, rh) + `${SP(70, '{{rsvpCaps}}', '{{rsvpSize}}', 3.2, rc)}${T(rc, 140, 'Répondez', 50, PIN)}<text x="64" y="200" font-family="${SERIF}" font-size="17" font-style="italic" fill="{{ink}}">M</text><path d="M86 200H${rw - 64}" stroke="{{ink}}" stroke-width=".8"></path>${T(rc, 244, 'joyfully accepts &#160; ☐ &#160;&#160;&#160; regretfully declines &#160; ☐', 15, SERIF, 'font-style="italic"')}`,
    { ...COLOURS[name], rsvpCaps: 'KINDLY REPLY BY THE FIRST OF MAY', rsvpSize: '11' });
}

/* ───── the photographed scenes, 1000 × 1500 ───── */
function waxBlob(r, seed) { let s = seed; const g = () => ((s = (s * 16807) % 2147483647) / 2147483647); let d = ''; for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, rr = r * (1 + (g() - .5) * .09 + Math.sin(a * 5 + seed) * .035); d += (i ? 'L' : 'M') + f(Math.cos(a) * rr) + ' ' + f(Math.sin(a) * rr); } return d + 'Z'; }
const WAX = `<filter id="wax" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="8" result="h"></feGaussianBlur><feDiffuseLighting in="h" surfaceScale="9" diffuseConstant="1.25" lighting-color="#fff" result="df"><feDistantLight azimuth="225" elevation="38"></feDistantLight></feDiffuseLighting><feComponentTransfer in="df" result="df2"><feFuncR type="linear" slope=".7" intercept=".42"></feFuncR><feFuncG type="linear" slope=".7" intercept=".42"></feFuncG><feFuncB type="linear" slope=".7" intercept=".42"></feFuncB></feComponentTransfer><feBlend in="SourceGraphic" in2="df2" mode="multiply" result="body"></feBlend><feSpecularLighting in="h" surfaceScale="9" specularConstant=".8" specularExponent="28" lighting-color="#fff" result="sp"><feDistantLight azimuth="225" elevation="42"></feDistantLight></feSpecularLighting><feColorMatrix in="sp" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  .6 .6 .6 0 -1.45" result="sp2"></feColorMatrix><feComposite in="sp2" in2="SourceAlpha" operator="in" result="spi"></feComposite><feMerge result="m"><feMergeNode in="body"></feMergeNode><feMergeNode in="spi"></feMergeNode></feMerge><feComposite in="m" in2="SourceAlpha" operator="in"></feComposite></filter>
<filter id="waxpress" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur in="SourceAlpha" stdDeviation="1.1" result="ab"></feGaussianBlur><feOffset in="ab" dx="-1.4" dy="-1.6" result="o1"></feOffset><feComposite in="SourceAlpha" in2="o1" operator="out" result="in1"></feComposite><feFlood flood-color="#000" flood-opacity=".55"></feFlood><feComposite in2="in1" operator="in" result="sh"></feComposite><feOffset in="ab" dx="1.3" dy="1.5" result="o2"></feOffset><feComposite in="SourceAlpha" in2="o2" operator="out" result="in2"></feComposite><feFlood flood-color="#fff" flood-opacity=".35"></feFlood><feComposite in2="in2" operator="in" result="hi"></feComposite><feMerge><feMergeNode in="sh"></feMergeNode><feMergeNode in="hi"></feMergeNode></feMerge></filter>`;
const kebab = (k) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
const imp = (name, piece, keys, w, h) => `<dc-import name="${name}-${piece}" ${keys.map((k) => `${kebab(k)}="{{${k}}}"`).join(' ')} hint-size="${w}px,${h}px"></dc-import>`;
const place = (x, y, rot, scale, inner) => `<div style="position:absolute;left:${x}px;top:${y}px;transform:rotate(${rot}deg) scale(${scale});transform-origin:0 0;filter:drop-shadow(1px 2px 1.5px rgba(40,25,10,.35)) drop-shadow(14px 18px 14px rgba(40,25,10,.26))">${inner}</div>`;
for (const name of Object.keys(INV)) {
  const keys = Object.keys(COLOURS[name]);
  const props = { linen: '#DDD3C4', env: '#EEE6D8', liner: '#5A1E29', liner2: '#F6F0E4', wax: '#B8954F', waxInk: '#C9A866', initials: 'C A', ...COLOURS[name] };
  const html = `<div style="width:1000px;height:1500px;position:relative;overflow:hidden;background:{{linen}} url(real-linen.jpg) center/cover;background-blend-mode:multiply">
<svg width="1000" height="1500" viewBox="0 0 1000 1500" aria-hidden="true" style="position:absolute;inset:0"><defs><pattern id="ln" width="36" height="36" patternUnits="userSpaceOnUse"><rect width="36" height="36" fill="{{liner2}}"></rect><rect width="18" height="36" fill="{{liner}}"></rect></pattern><filter id="sf" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="12" dy="18" stdDeviation="14" flood-color="#3a2412" flood-opacity=".28"></feDropShadow></filter></defs>
<g transform="translate(540 700) rotate(5)" filter="url(#sf)"><path d="M-380-120L0-520C10-530 20-530 30-520L380-120Z" fill="{{env}}"></path><path d="M-352-124L2-496C10-504 18-504 26-496L352-124Z" fill="url(#ln)"></path><path d="M-380-120H380V400H-380Z" fill="{{env}}"></path></g></svg>
${place(560, 900, 7, .95, imp(name, 'RSVP', keys, 420, 300))}${place(110, 880, -6, .92, imp(name, 'Details', keys, 420, 560))}${place(190, 200, -2.5, 1.2, imp(name, 'Invitation', keys, 500, 700))}
<svg width="1000" height="1500" viewBox="0 0 1000 1500" aria-hidden="true" style="position:absolute;inset:0;pointer-events:none"><defs>${WAX}<radialGradient id="day" cx=".12" cy=".05" r="1.25"><stop offset="0" stop-color="#fff" stop-opacity=".2"></stop><stop offset=".45" stop-color="#fff" stop-opacity="0"></stop><stop offset="1" stop-color="#1c1006" stop-opacity=".3"></stop></radialGradient></defs>
<g transform="translate(870 330)"><path d="${waxBlob(46, 7)}" fill="#000" opacity=".28" transform="translate(5 7)" style="filter:blur(5px)"></path><path d="${waxBlob(46, 7)}" fill="{{wax}}" filter="url(#wax)"></path><g filter="url(#waxpress)" fill="none" stroke="{{waxInk}}"><circle r="31" stroke-width="2.6"></circle><circle r="26" stroke-width=".9" stroke-dasharray="1 4"></circle></g><text y="9" text-anchor="middle" font-family="${PIN}" font-size="30" fill="{{waxInk}}" filter="url(#waxpress)">{{initials}}</text></g>
<rect width="1000" height="1500" fill="url(#day)" style="mix-blend-mode:multiply"></rect></svg></div>`;
  write(`${name}-Flatlay`, `${name} suite`, 1000, 1500, html, props, true);
}

// Draw Le Salon's flowers as see-through pictures, three times the card size (sharp enough to print).
{
  const { default: puppeteer } = await import('puppeteer');
  const { execFileSync } = await import('node:child_process');
  const b = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] }); const pg = await b.newPage();
  for (const { tag, w, h } of FLOWER_JOBS) for (const look of ['velvet', 'silver']) {
    const svg = salonFlowersVector(w, h).replaceAll('{{velvetShow}}', look === 'velvet' ? 'inline' : 'none').replaceAll('{{silverShow}}', look === 'silver' ? 'inline' : 'none');
    await pg.setViewport({ width: w, height: h, deviceScaleFactor: 3 });
    await pg.setContent(`<!doctype html><html><body style="margin:0;background:transparent"><svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${svg}</svg></body></html>`);
    const png = join(root, 'designs', `.salon-${tag}-${look}.png`), out = join(root, 'src', `salon-flowers-${tag}-${look}.webp`);
    await pg.screenshot({ path: png, omitBackground: true });
    execFileSync('cwebp', ['-quiet', '-q', '86', '-alpha_q', '90', png, '-o', out]);
    execFileSync('rm', ['-f', png]);
  }
  await b.close();
}
console.log('Made Montvallon, Ondine, Riva, Les Cygnes (Cygnes), Le Cygne (Cygne) and Le Salon (Salon) designs.');
