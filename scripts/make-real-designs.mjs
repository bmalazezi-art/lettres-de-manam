// Makes the "real paper" suites as design files in designs/:
//   Hartwell   · letterpress on torn-edge cotton, blind-debossed crest
//   Oliveraie  · gold foil on olive board, gold wax seal
//   Valmont    · ivory card under a vellum band, bordeaux wax seal
// The cards are lit like a photograph (paper tooth, ink pressed in, foil catching the light).
// Elements with class "fx" lose their lighting in print files, and "fxclip" loses its torn-edge clip,
// so the printer gets clean artwork (server/render.mjs adds body.print).
//
//   node scripts/make-real-designs.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = (name, html) => writeFileSync(join(root, 'designs', name + '.dc.html'), html);

/* ───────── building blocks ───────── */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function deckle(w, h, amp, seed, step = 2.5) {
  const r = rng(seed); const pts = []; let wob = 0;
  const side = (x0, y0, x1, y1, nx, ny) => {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / step);
    for (let i = 0; i < n; i++) {
      const t = i / n; wob = wob * 0.55 + (r() - 0.5) * 0.9;
      const d = (wob * 0.6 + (r() < 0.06 ? r() * 0.9 : 0)) * amp;
      pts.push([x0 + (x1 - x0) * t + nx * d, y0 + (y1 - y0) * t + ny * d]);
    }
  };
  side(0, 0, w, 0, 0, -1); side(w, 0, w, h, 1, 0); side(w, h, 0, h, 0, 1); side(0, h, 0, 0, -1, 0);
  return 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
}
const cut = (w, h, r = 2) => `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`;
function waxBlob(r, seed) {
  const g = rng(seed); let d = '';
  for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, rr = r * (1 + (g() - 0.5) * 0.09 + Math.sin(a * 5 + seed) * 0.035); d += (i ? 'L' : 'M') + (Math.cos(a) * rr).toFixed(1) + ' ' + (Math.sin(a) * rr).toFixed(1); }
  return d + 'Z';
}
function laurel(cx, cy, r, side, n = 11) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (0.62 + (i / n) * 0.78) * (side < 0 ? 1 : -1) + (side < 0 ? 0 : Math.PI);
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, rot = (a * 180) / Math.PI + (side < 0 ? 90 : -90) + side * 28;
    s += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="3.4" ry="8.4" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"></ellipse>`;
  }
  return s;
}

const LIGHT = 'azimuth="225" elevation="48"';
const F = {
  paper: (tooth = 1.05, relief = 1.05) => `<filter id="paper" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${tooth}" numOctaves="4" seed="3" result="n"></feTurbulence><feDiffuseLighting in="n" surfaceScale="${relief}" diffuseConstant="1" lighting-color="#fff" result="lit"><feDistantLight ${LIGHT}></feDistantLight></feDiffuseLighting><feColorMatrix in="lit" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="g"></feColorMatrix><feComponentTransfer in="g" result="g2"><feFuncR type="linear" slope="0.5" intercept="0.62"></feFuncR><feFuncG type="linear" slope="0.5" intercept="0.62"></feFuncG><feFuncB type="linear" slope="0.5" intercept="0.62"></feFuncB></feComponentTransfer><feBlend in="SourceGraphic" in2="g2" mode="multiply" result="m"></feBlend><feComposite in="m" in2="SourceAlpha" operator="in"></feComposite></filter>`,
  tooth: (tooth = 1.05, relief = 1.05) => `<filter id="tooth" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${tooth}" numOctaves="4" seed="3"></feTurbulence><feDiffuseLighting surfaceScale="${relief}" diffuseConstant="1" lighting-color="#fff"><feDistantLight ${LIGHT}></feDistantLight></feDiffuseLighting><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -0.33 -0.33 -0.33 0 0.62"></feColorMatrix></filter>`,
  press: (depth = 0.26, bite = 1.0) => `<filter id="press" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="7" result="grain"></feTurbulence><feDisplacementMap in="SourceGraphic" in2="grain" scale="${bite}" xChannelSelector="R" yChannelSelector="G" result="ink"></feDisplacementMap><feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" seed="11" result="blot"></feTurbulence><feColorMatrix in="blot" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.9 1.15" result="dens"></feColorMatrix><feComposite in="ink" in2="dens" operator="in" result="mott"></feComposite><feMerge result="inkd"><feMergeNode in="mott"></feMergeNode><feMergeNode in="mott"></feMergeNode></feMerge><feGaussianBlur in="SourceAlpha" stdDeviation="0.5" result="ab"></feGaussianBlur><feOffset in="ab" dx="-0.7" dy="-0.8" result="o1"></feOffset><feComposite in="SourceAlpha" in2="o1" operator="out" result="inner"></feComposite><feFlood flood-color="#000" flood-opacity="${depth}"></feFlood><feComposite in2="inner" operator="in" result="shade"></feComposite><feOffset in="ab" dx="0.7" dy="0.8" result="o2"></feOffset><feComposite in="o2" in2="SourceAlpha" operator="out" result="lipA"></feComposite><feFlood flood-color="#fff" flood-opacity="0.22"></feFlood><feComposite in2="lipA" operator="in" result="lip"></feComposite><feMerge><feMergeNode in="lip"></feMergeNode><feMergeNode in="inkd"></feMergeNode><feMergeNode in="shade"></feMergeNode></feMerge></filter>`,
  blind: () => `<filter id="blind" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="1.1" result="ab"></feGaussianBlur><feOffset in="ab" dx="-1.2" dy="-1.4" result="o1"></feOffset><feComposite in="SourceAlpha" in2="o1" operator="out" result="in1"></feComposite><feFlood flood-color="#3a2a1a" flood-opacity="0.38"></feFlood><feComposite in2="in1" operator="in" result="sh"></feComposite><feOffset in="ab" dx="1.1" dy="1.3" result="o2"></feOffset><feComposite in="SourceAlpha" in2="o2" operator="out" result="in2"></feComposite><feFlood flood-color="#fff" flood-opacity="0.7"></feFlood><feComposite in2="in2" operator="in" result="hi"></feComposite><feFlood flood-color="#000" flood-opacity="0.035"></feFlood><feComposite in2="SourceAlpha" operator="in" result="floor"></feComposite><feMerge><feMergeNode in="floor"></feMergeNode><feMergeNode in="sh"></feMergeNode><feMergeNode in="hi"></feMergeNode></feMerge></filter>`,
  foil: () => `<filter id="foil" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="0.7" result="h"></feGaussianBlur><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="5" result="cr"></feTurbulence><feComposite in="cr" in2="h" operator="arithmetic" k1="0" k2="0.25" k3="1" k4="0" result="hm"></feComposite><feSpecularLighting in="hm" surfaceScale="2.2" specularConstant="1.25" specularExponent="18" lighting-color="#FFF4D6" result="spec"><feDistantLight azimuth="225" elevation="38"></feDistantLight></feSpecularLighting><feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn"></feComposite><feComposite in="SourceGraphic" in2="specIn" operator="arithmetic" k1="0" k2="1" k3="0.9" k4="0" result="metal"></feComposite><feGaussianBlur in="SourceAlpha" stdDeviation="0.6" result="ab"></feGaussianBlur><feOffset in="ab" dx="-0.7" dy="-0.8" result="o1"></feOffset><feComposite in="SourceAlpha" in2="o1" operator="out" result="inner"></feComposite><feFlood flood-color="#3b2a10" flood-opacity="0.45"></feFlood><feComposite in2="inner" operator="in" result="shade"></feComposite><feMerge><feMergeNode in="metal"></feMergeNode><feMergeNode in="shade"></feMergeNode></feMerge></filter>`,
  edge: () => `<filter id="edge" x="-3%" y="-3%" width="106%" height="106%"><feMorphology in="SourceAlpha" operator="erode" radius="2.4" result="core"></feMorphology><feComposite in="SourceAlpha" in2="core" operator="out" result="rim"></feComposite><feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="9" result="fz"></feTurbulence><feComposite in="fz" in2="rim" operator="in" result="rimfz"></feComposite><feColorMatrix in="rimfz" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.9 0"></feColorMatrix></filter>`,
  wax: () => `<filter id="wax" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="8" result="h"></feGaussianBlur><feDiffuseLighting in="h" surfaceScale="9" diffuseConstant="1.25" lighting-color="#fff" result="df"><feDistantLight azimuth="225" elevation="38"></feDistantLight></feDiffuseLighting><feComponentTransfer in="df" result="df2"><feFuncR type="linear" slope="0.7" intercept="0.42"></feFuncR><feFuncG type="linear" slope="0.7" intercept="0.42"></feFuncG><feFuncB type="linear" slope="0.7" intercept="0.42"></feFuncB></feComponentTransfer><feBlend in="SourceGraphic" in2="df2" mode="multiply" result="body"></feBlend><feSpecularLighting in="h" surfaceScale="9" specularConstant="0.8" specularExponent="28" lighting-color="#fff" result="sp"><feDistantLight azimuth="225" elevation="42"></feDistantLight></feSpecularLighting><feColorMatrix in="sp" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0.6 0.6 0.6 0 -1.45" result="sp2"></feColorMatrix><feComposite in="sp2" in2="SourceAlpha" operator="in" result="spi"></feComposite><feMerge result="m"><feMergeNode in="body"></feMergeNode><feMergeNode in="spi"></feMergeNode></feMerge><feComposite in="m" in2="SourceAlpha" operator="in"></feComposite></filter>`,
  waxpress: () => `<filter id="waxpress" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="1.1" result="ab"></feGaussianBlur><feOffset in="ab" dx="-1.4" dy="-1.6" result="o1"></feOffset><feComposite in="SourceAlpha" in2="o1" operator="out" result="in1"></feComposite><feFlood flood-color="#000" flood-opacity="0.55"></feFlood><feComposite in2="in1" operator="in" result="sh"></feComposite><feOffset in="ab" dx="1.3" dy="1.5" result="o2"></feOffset><feComposite in="SourceAlpha" in2="o2" operator="out" result="in2"></feComposite><feFlood flood-color="#fff" flood-opacity="0.35"></feFlood><feComposite in2="in2" operator="in" result="hi"></feComposite><feMerge><feMergeNode in="sh"></feMergeNode><feMergeNode in="hi"></feMergeNode></feMerge></filter>`,
  bend: () => `<linearGradient id="bend" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"></stop><stop offset=".5" stop-color="#fff" stop-opacity="0"></stop><stop offset="1" stop-color="#6b5640" stop-opacity=".10"></stop></linearGradient>`,
  gold: () => `<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B8934E"></stop><stop offset=".3" stop-color="#E2C88A"></stop><stop offset=".5" stop-color="#A9823F"></stop><stop offset=".72" stop-color="#D6B774"></stop><stop offset="1" stop-color="#8E6B2E"></stop></linearGradient>`,
};

const FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pinyon+Script&amp;family=Monsieur+La+Doulaise&amp;family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&amp;family=Cormorant+SC:wght@500&amp;display=swap">';
const CAPS = "'Cormorant SC', 'Cormorant Garamond', Georgia, serif", SERIF = "'Cormorant Garamond', Georgia, serif", PIN = "'Pinyon Script', cursive", MON = "'Monsieur La Doulaise', 'Pinyon Script', cursive";
// a centred line of text; size may be a {{hole}} so long words can shrink
const T = (x, y, hole, size, fam, extra = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-family="${fam}" font-size="${size}" ${extra}>${hole}</text>`;

function file(title, w, h, body, props) {
  const p = {};
  for (const [k, v] of Object.entries(props)) p[k] = { editor: /^#/.test(v) ? 'color' : 'text', default: v };
  p.$preview = { width: w, height: h };
  const json = JSON.stringify(p).replace(/&/g, '&amp;').replace(/'/g, '&#39;');
  return `<!doctype html>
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
${body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${json}'>
class Component extends DCLogic {}
</script>
</body>
</html>
`;
}

// A card: paper face (lit), its artwork, the tooth over the ink, and a soft bend of light.
// shape: path used to clip on screen (torn edge); in print the card is a clean rectangle.
function card(w, h, { shape, fill, filters, art, tooth = true, edge = false, thick }) {
  return `<div style="width:${w}px;height:${h}px;position:relative">
<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" style="position:absolute;inset:0;overflow:visible">
<defs>${filters}<clipPath id="cl"><path d="${shape}"></path></clipPath></defs>
<g class="fxclip" clip-path="url(#cl)">
<rect width="${w}" height="${h}" fill="${fill}" class="fx" filter="url(#paper)"></rect>
${art}
${tooth ? `<rect width="${w}" height="${h}" fill="#000" class="fx decor" filter="url(#tooth)" opacity=".5"></rect>` : ''}
<rect width="${w}" height="${h}" fill="url(#bend)" class="decor"></rect>
</g>
${edge ? `<path d="${shape}" fill="${fill}" class="decor" filter="url(#edge)"></path>` : ''}
${thick ? `<g class="decor"><path d="M${w} 2 V${h} H2" fill="none" stroke="${thick[0]}" stroke-width="2" opacity=".7"></path><path d="M0 ${h - 2} V0 H${w - 2}" fill="none" stroke="${thick[1]}" stroke-width="1.1" opacity=".5"></path></g>` : ''}
</svg>
</div>`;
}

/* ───────── HARTWELL · letterpress on torn cotton ───────── */
{
  const w = 500, h = 700, c = w / 2;
  const art = `
<style>body.print .crest{fill:currentColor;opacity:.3}</style><g class="fx crest" filter="url(#blind)" fill="{{paper}}" color="{{ink}}">${laurel(c, 98, 40, -1)}${laurel(c, 98, 40, 1)}<text x="${c}" y="113" text-anchor="middle" font-family="${PIN}" font-size="40">{{initialsSpace}}</text></g>
<g fill="{{ink}}" class="fx" filter="url(#press)">
${T(c, 190, '{{headTop}}', 12.5, CAPS, 'letter-spacing="3.6"')}
${T(c, 282, '{{name1}}', '{{name1Size}}', PIN)}
${T(c, 330, '{{andWord}}', 23, SERIF, 'font-style="italic"')}
${T(c, 410, '{{name2}}', '{{name2Size}}', PIN)}
${T(c, 464, '{{reqA}}', 17, SERIF, 'font-style="italic"')}
${T(c, 487, '{{reqB}}', 17, SERIF, 'font-style="italic"')}
${T(c, 536, '{{dateCaps}}', '{{dateSize}}', CAPS, 'letter-spacing="2.6"')}
${T(c, 557, '{{yearTime}}', '{{yearSize}}', CAPS, 'letter-spacing="1.8"')}
${T(c, 600, '{{venue}}', '{{venueSize}}', SERIF)}
${T(c, 624, '{{reception}}', '{{receptionSize}}', SERIF, 'font-style="italic"')}
${T(c, 662, '{{town}}', 10.5, CAPS, 'letter-spacing="3.4"')}
</g>`;
  out('Hartwell-Invitation', file('Hartwell invitation', w, h, card(w, h, { shape: deckle(w, h, 2.6, 21), fill: '{{paper}}', filters: F.paper() + F.tooth() + F.press() + F.blind() + F.edge() + F.bend(), art, edge: true }), {
    paper: '#F7F3EA', ink: '#5B1E2A', initialsSpace: 'E S', headTop: 'TOGETHER WITH THEIR FAMILIES', name1: 'Eleanor', name2: 'Sebastian', name1Size: '74', name2Size: '74', andWord: 'and',
    reqA: 'request the pleasure of your company', reqB: 'at the celebration of their marriage', dateCaps: 'SATURDAY THE TWELFTH OF JUNE', dateSize: '13.5',
    yearTime: 'TWO THOUSAND AND TWENTY-SEVEN · AT TWO O’CLOCK', yearSize: '10.5', venue: 'The Church of St Michael, Coln St Aldwyns', venueSize: '17',
    reception: 'and afterwards at Ashcombe Park', receptionSize: '17', town: 'GLOUCESTERSHIRE' }));

  const dw = 420, dh = 560, dc = dw / 2;
  const sec = (y, i) => `${T(dc, y, `{{d${i}l}}`, 11, CAPS, 'letter-spacing="3"')}${T(dc, y + 24, `{{d${i}t}}`, `{{d${i}s}}`, SERIF, 'font-style="italic"')}`;
  const dart = `<g fill="{{cream}}" class="fx" filter="url(#press)">
${T(dc, 66, 'THE DETAILS', 11, CAPS, 'letter-spacing="4"')}
${T(dc, 128, 'Good to know', 44, PIN)}
<path d="M${dc - 40} 156 H${dc + 40}" stroke="{{cream}}" stroke-width=".8"></path>
${sec(214, 1)}${sec(306, 2)}${sec(398, 3)}${sec(474, 4)}
</g>`;
  out('Hartwell-Details', file('Hartwell details card', dw, dh, card(dw, dh, { shape: cut(dw, dh), fill: '{{card}}', filters: F.paper(1.1, 0.9) + F.tooth(1.1, 0.9) + F.press(0.4) + F.bend(), art: dart, thick: ['#2a0c12', '#a3606c'] }), {
    card: '#5B1E2A', cream: '#F1E6D6', d1l: 'DRESS CODE', d1t: 'Black tie optional', d1s: '17', d2l: 'WHERE TO STAY', d2t: 'Rooms are held at The Swan, Bibury', d2s: '17',
    d3l: 'CHILDREN', d3t: 'An adults-only celebration', d3s: '17', d4l: 'R.S.V.P.', d4t: 'Kindly reply by the first of May', d4s: '17' }));

  const rw = 420, rh = 300, rc = rw / 2;
  const rart = `<g fill="{{ink}}" class="fx" filter="url(#press)">
${T(rc, 66, '{{rsvpCaps}}', '{{rsvpSize}}', CAPS, 'letter-spacing="3.4"')}
${T(rc, 140, 'Répondez', 54, PIN)}
<text x="60" y="206" font-family="${SERIF}" font-size="17" font-style="italic">M</text><path d="M82 206 H${rw - 60}" stroke="{{ink}}" stroke-width=".8"></path>
${T(rc, 250, 'joyfully accepts &#160; ☐ &#160;&#160;&#160; regretfully declines &#160; ☐', 15, SERIF, 'font-style="italic"')}
</g>`;
  out('Hartwell-RSVP', file('Hartwell reply card', rw, rh, card(rw, rh, { shape: deckle(rw, rh, 2.4, 77), fill: '{{paper}}', filters: F.paper() + F.tooth() + F.press() + F.edge() + F.bend(), art: rart, edge: true }), {
    paper: '#F7F3EA', ink: '#5B1E2A', rsvpCaps: 'KINDLY REPLY BY THE FIRST OF MAY', rsvpSize: '11.5' }));
}

/* ───────── OLIVERAIE · gold foil on olive board ───────── */
{
  const w = 500, h = 700, c = w / 2;
  const art = `<rect x="28" y="28" width="${w - 56}" height="${h - 56}" fill="none" stroke="url(#gold)" stroke-width="1.6" class="fx" filter="url(#foil)"></rect>
<g fill="url(#gold)" class="fx" filter="url(#foil)">
${T(c, 122, '{{headTop}}', 12.5, CAPS, 'letter-spacing="4.4"')}
${T(c, 244, '{{name1}}', '{{name1Size}}', PIN)}
${T(c, 302, '&amp;', 38, PIN)}
${T(c, 386, '{{name2}}', '{{name2Size}}', PIN)}
${T(c, 452, '{{dateLine}}', '{{dateSize}}', SERIF, 'font-style="italic"')}
${T(c, 484, '{{yearWords}}', 12, CAPS, 'letter-spacing="3.2"')}
${T(c, 505, '{{timeCaps}}', 12, CAPS, 'letter-spacing="3.2"')}
${T(c, 560, '{{venue}}', '{{venueSize}}', SERIF)}
${T(c, 586, '{{town}}', 11.5, CAPS, 'letter-spacing="4"')}
${T(c, 646, '{{evening}}', 16, SERIF, 'font-style="italic"')}
</g>`;
  out('Oliveraie-Invitation', file('Oliveraie invitation', w, h, card(w, h, { shape: cut(w, h), fill: '{{board}}', filters: F.paper(1.1, 0.9) + F.foil() + F.gold() + F.bend(), art, tooth: false, thick: ['{{edgeDark}}', '{{edgeLight}}'] }), {
    board: '#4B5236', edgeDark: '#2E3320', edgeLight: '#9AA07A', headTop: 'WE ARE GETTING MARRIED', name1: 'Inès', name2: 'Gabriel', name1Size: '88', name2Size: '88',
    dateLine: 'Saturday, the nineteenth of June', dateSize: '20', yearWords: 'TWO THOUSAND AND TWENTY-SEVEN', timeCaps: 'AT HALF PAST FIVE', venue: 'Domaine des Oliviers', venueSize: '22',
    town: 'PROVENCE', evening: 'dinner & dancing to follow' }));

  const dw = 420, dh = 560, dc = dw / 2;
  const sec = (y, i) => `${T(dc, y, `{{d${i}l}}`, 11, CAPS, 'letter-spacing="3"')}${T(dc, y + 24, `{{d${i}t}}`, `{{d${i}s}}`, SERIF, 'font-style="italic"')}`;
  const dart = `<rect x="22" y="22" width="${dw - 44}" height="${dh - 44}" fill="none" stroke="url(#gold)" stroke-width="1.3" class="fx" filter="url(#foil)"></rect>
<g fill="url(#gold)" class="fx" filter="url(#foil)">${T(dc, 118, 'Details', 50, PIN)}</g>
<g fill="{{board}}" class="fx" filter="url(#press)">${T(dc, 66, 'GOOD TO KNOW', 11, CAPS, 'letter-spacing="4"')}${sec(204, 1)}${sec(296, 2)}${sec(388, 3)}${sec(466, 4)}</g>`;
  out('Oliveraie-Details', file('Oliveraie details card', dw, dh, card(dw, dh, { shape: cut(dw, dh), fill: '{{paper}}', filters: F.paper() + F.tooth() + F.press() + F.foil() + F.gold() + F.bend(), art: dart }), {
    paper: '#F4EFE3', board: '#4B5236', d1l: 'DRESS CODE', d1t: 'Summer elegant, soft colours', d1s: '17', d2l: 'WHERE TO STAY', d2t: 'Rooms are held in the village', d2s: '17',
    d3l: 'TRAVEL', d3t: 'A shuttle runs from Aix at four', d3s: '17', d4l: 'R.S.V.P.', d4t: 'Kindly reply by the first of May', d4s: '17' }));

  const rw = 420, rh = 300, rc = rw / 2;
  const rart = `<rect x="18" y="18" width="${rw - 36}" height="${rh - 36}" fill="none" stroke="url(#gold)" stroke-width="1.2" class="fx" filter="url(#foil)"></rect>
<g fill="url(#gold)" class="fx" filter="url(#foil)">
${T(rc, 64, '{{rsvpCaps}}', '{{rsvpSize}}', CAPS, 'letter-spacing="3.4"')}
${T(rc, 136, 'Répondez', 52, PIN)}
<text x="60" y="200" font-family="${SERIF}" font-size="17" font-style="italic">M</text><path d="M82 200 H${rw - 60}" stroke="url(#gold)" stroke-width=".9"></path>
${T(rc, 246, 'joyfully accepts &#160; ☐ &#160;&#160;&#160; regretfully declines &#160; ☐', 15, SERIF, 'font-style="italic"')}
</g>`;
  out('Oliveraie-RSVP', file('Oliveraie reply card', rw, rh, card(rw, rh, { shape: cut(rw, rh), fill: '{{board}}', filters: F.paper(1.1, 0.9) + F.foil() + F.gold() + F.bend(), art: rart, tooth: false, thick: ['{{edgeDark}}', '{{edgeLight}}'] }), {
    board: '#4B5236', edgeDark: '#2E3320', edgeLight: '#9AA07A', rsvpCaps: 'KINDLY REPLY BY THE FIRST OF MAY', rsvpSize: '11.5' }));
}

/* ───────── VALMONT · ivory card, vellum band, bordeaux wax ───────── */
{
  const w = 500, h = 700, c = w / 2;
  const art = `<g fill="{{ink}}" class="fx" filter="url(#press)">
${T(c, 92, '{{headTop}}', 12, CAPS, 'letter-spacing="4"')}
${T(c, 192, '{{name1}}', '{{name1Size}}', MON)}
${T(c, 240, '&amp;', 40, MON)}
${T(c, 316, '{{name2}}', '{{name2Size}}', MON)}
${T(c, 532, '{{request}}', 16, SERIF, 'font-style="italic"')}
${T(c, 572, '{{dateCaps}}', '{{dateSize}}', CAPS, 'letter-spacing="2.2"')}
${T(c, 614, '{{venue}}', '{{venueSize}}', SERIF)}
${T(c, 638, '{{reception}}', '{{receptionSize}}', SERIF, 'font-style="italic"')}
${T(c, 670, '{{town}}', 10.5, CAPS, 'letter-spacing="4"')}
</g>`;
  out('Valmont-Invitation', file('Valmont invitation', w, h, card(w, h, { shape: cut(w, h), fill: '{{paper}}', filters: F.paper() + F.tooth() + F.press() + F.bend(), art }), {
    paper: '#F4EEE3', ink: '#4A1C24', headTop: 'TOGETHER WITH THEIR FAMILIES', name1: 'Charlotte', name2: 'Edward', name1Size: '82', name2Size: '82',
    request: 'request the honour of your presence at their marriage', dateCaps: 'SATURDAY THE FOURTEENTH OF AUGUST · AT FOUR O’CLOCK', dateSize: '11',
    venue: 'Château de Valmont', venueSize: '21', reception: 'and afterwards for dinner and dancing', receptionSize: '15.5', town: 'ÎLE-DE-FRANCE' }));

  // The vellum band: frosted on screen (whatever lies beneath shows through), printed date left and right.
  const vw = 540, vh = 160;
  out('Valmont-Vellum', file('Valmont vellum band', vw, vh, `<div class="vface" style="width:${vw}px;height:${vh}px;position:relative;-webkit-backdrop-filter:blur(2.4px) brightness(1.05);backdrop-filter:blur(2.4px) brightness(1.05);background:linear-gradient(90deg,rgba(255,255,255,.5),rgba(255,255,255,.6) 35%,rgba(255,255,255,.46) 60%,rgba(255,255,255,.55));box-shadow:inset 0 1px 0 rgba(255,255,255,.85),inset 0 -1px 0 rgba(122,106,88,.25);font-family:${CAPS};color:{{ink}}">
<svg width="${vw}" height="${vh}" viewBox="0 0 ${vw} ${vh}" aria-hidden="true" style="position:absolute;inset:0">
<defs><filter id="sheen" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.004 0.06" numOctaves="2" seed="12"></feTurbulence><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .5 -.12"></feColorMatrix></filter></defs>
<rect width="${vw}" height="${vh}" fill="#fff" class="decor" filter="url(#sheen)"></rect>
<text x="${vw / 2 - 160}" y="${vh / 2 + 6}" text-anchor="middle" font-family="${CAPS}" font-size="15" letter-spacing="4" fill="{{ink}}" opacity=".8">{{dateRoman}}</text>
<text x="${vw / 2 + 160}" y="${vh / 2 + 6}" text-anchor="middle" font-family="${CAPS}" font-size="15" letter-spacing="4" fill="{{ink}}" opacity=".8">{{yearRoman}}</text>
</svg></div>`, { ink: '#4A1C24', dateRoman: '14 · VIII', yearRoman: 'MMXXVII' }));

  const dw = 420, dh = 560, dc = dw / 2;
  const sec = (y, i) => `${T(dc, y, `{{d${i}l}}`, 11, CAPS, 'letter-spacing="3"')}${T(dc, y + 24, `{{d${i}t}}`, `{{d${i}s}}`, SERIF, 'font-style="italic"')}`;
  const dart = `<g fill="{{cream}}" class="fx" filter="url(#press)">
${T(dc, 66, 'GOOD TO KNOW', 11, CAPS, 'letter-spacing="4"')}
${T(dc, 130, 'Détails', 52, MON)}
<path d="M${dc - 40} 158 H${dc + 40}" stroke="{{cream}}" stroke-width=".8"></path>
${sec(214, 1)}${sec(306, 2)}${sec(398, 3)}${sec(474, 4)}
</g>`;
  out('Valmont-Details', file('Valmont details card', dw, dh, card(dw, dh, { shape: cut(dw, dh), fill: '{{card}}', filters: F.paper(1.1, 0.9) + F.tooth(1.1, 0.9) + F.press(0.4) + F.bend(), art: dart, thick: ['#26090f', '#9b5a66'] }), {
    card: '#4A1C24', cream: '#F2E8DA', d1l: 'DRESS CODE', d1t: 'Black tie', d1s: '17', d2l: 'WHERE TO STAY', d2t: 'Rooms are held at the château', d2s: '17',
    d3l: 'TRAVEL', d3t: 'Cars from Paris at half past two', d3s: '17', d4l: 'R.S.V.P.', d4t: 'Kindly reply by the first of May', d4s: '17' }));

  const rw = 420, rh = 300, rc = rw / 2;
  const rart = `<g fill="{{ink}}" class="fx" filter="url(#press)">
${T(rc, 64, '{{rsvpCaps}}', '{{rsvpSize}}', CAPS, 'letter-spacing="3.4"')}
${T(rc, 140, 'Répondez', 58, MON)}
<text x="60" y="204" font-family="${SERIF}" font-size="17" font-style="italic">M</text><path d="M82 204 H${rw - 60}" stroke="{{ink}}" stroke-width=".8"></path>
${T(rc, 248, 'joyfully accepts &#160; ☐ &#160;&#160;&#160; regretfully declines &#160; ☐', 15, SERIF, 'font-style="italic"')}
</g>`;
  out('Valmont-RSVP', file('Valmont reply card', rw, rh, card(rw, rh, { shape: deckle(rw, rh, 2.4, 79), fill: '{{paper}}', filters: F.paper() + F.tooth() + F.press() + F.edge() + F.bend(), art: rart, edge: true }), {
    paper: '#F4EEE3', ink: '#4A1C24', rsvpCaps: 'KINDLY REPLY BY THE FIRST OF MAY', rsvpSize: '11.5' }));
}

/* ───────── the photographed scenes (1000 × 1500) ───────── */
// Linen comes from a photo-like image (made once by scripts/make-real-linen.mjs); light and shadows are drawn here.
function scene(title, name, parts, props, extraDefs = '', under = '', over = '') {
  const W = 1000, H = 1500;
  const leaf = (x0, y0, dx, dy, rot) => Array.from({ length: 11 }, (_, i) => { const t = i / 10, x = x0 + dx * t + (i % 2 ? 32 : -32), y = y0 + dy * t, a = i % 2 ? 40 : -35; return `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(44 - t * 12).toFixed(0)}" ry="${(18 - t * 4).toFixed(0)}" transform="rotate(${a + rot} ${x.toFixed(0)} ${y.toFixed(0)})"></ellipse>`; }).join('');
  const body = `<div style="width:${W}px;height:${H}px;position:relative;overflow:hidden;background:{{linen}} url(real-linen.jpg) center/cover;background-blend-mode:multiply">
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position:absolute;inset:0">
<defs>${F.paper() + F.wax() + F.waxpress() + extraDefs}
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="14"></feGaussianBlur><feOffset dx="14" dy="18" result="s"></feOffset><feComponentTransfer><feFuncA type="linear" slope=".34"></feFuncA></feComponentTransfer><feMerge><feMergeNode></feMergeNode><feMergeNode in="SourceGraphic"></feMergeNode></feMerge></filter>
</defs>
${under}
</svg>
${parts}
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position:absolute;inset:0;pointer-events:none">
<defs>${extraDefs.includes('id="wax"') ? '' : ''}<filter id="leafb" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="17"></feGaussianBlur></filter>
<radialGradient id="day" cx="0.12" cy="0.05" r="1.25"><stop offset="0" stop-color="#fff" stop-opacity="0.2"></stop><stop offset="0.45" stop-color="#fff" stop-opacity="0"></stop><stop offset="1" stop-color="#1c1006" stop-opacity="0.34"></stop></radialGradient></defs>
${over}
<g filter="url(#leafb)" opacity=".15" fill="#2a1d10">${leaf(1080, -60, -420, 470, 120)}</g>
<rect width="${W}" height="${H}" fill="url(#day)" style="mix-blend-mode:multiply"></rect>
</svg>
</div>`;
  out(name, file(title, W, H, body, props));
}
const place = (x, y, rot, scale, inner, shadow = true) => `<div style="position:absolute;left:${x}px;top:${y}px;transform:rotate(${rot}deg) scale(${scale});transform-origin:0 0;${shadow ? 'filter:drop-shadow(1px 2px 1.5px rgba(40,25,10,.35)) drop-shadow(14px 18px 14px rgba(40,25,10,.26));' : ''}">${inner}</div>`;
const seal = (r, fill, ink, initials, seed) => `<path d="${waxBlob(r, seed)}" fill="#000" opacity=".26" transform="translate(6 8)" style="filter:blur(6px)"></path>
<path d="${waxBlob(r, seed)}" fill="${fill}" filter="url(#wax)"></path>
<g filter="url(#waxpress)" fill="${ink}"><circle r="${r * 0.68}" fill="none" stroke="${ink}" stroke-width="3"></circle><circle r="${r * 0.58}" fill="none" stroke="${ink}" stroke-width="1" stroke-dasharray="1 5"></circle><text y="${r * 0.26}" text-anchor="middle" font-family="${PIN}" font-size="${r * 0.7}">${initials}</text></g>`;

scene('Hartwell suite', 'Hartwell-Flatlay',
  place(170, 700, 5, 1.0, '<dc-import name="Hartwell-Details" card="{{card}}" cream="{{cream}}" hint-size="420px,560px"></dc-import>') +
  place(560, 1080, 9, 0.95, '<dc-import name="Hartwell-RSVP" paper="{{paper}}" ink="{{ink}}" hint-size="420px,300px"></dc-import>') +
  place(150, 150, -2.2, 1.18, '<dc-import name="Hartwell-Invitation" paper="{{paper}}" ink="{{ink}}" hint-size="500px,700px"></dc-import>'),
  { linen: '#D9CFBF', paper: '#F7F3EA', ink: '#5B1E2A', card: '#5B1E2A', cream: '#F1E6D6', env: '#5D6446' }, '',
  `<g transform="translate(330 250) rotate(6)" filter="url(#soft)"><path d="${cut(640, 460, 3)}" fill="{{env}}" filter="url(#paper)"></path><path d="M0 0 L320 210 L640 0" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="1.4"></path></g>`);

scene('Oliveraie suite', 'Oliveraie-Flatlay',
  place(540, 1000, 6, 0.9, '<dc-import name="Oliveraie-Details" paper="{{paper}}" board="{{board}}" hint-size="420px,560px"></dc-import>') +
  place(170, 130, 3, 1.18, '<dc-import name="Oliveraie-Invitation" board="{{board}}" edge-dark="{{edgeDark}}" edge-light="{{edgeLight}}" hint-size="500px,700px"></dc-import>') +
  place(90, 1090, -8, 0.92, '<dc-import name="Oliveraie-RSVP" board="{{board}}" edge-dark="{{edgeDark}}" edge-light="{{edgeLight}}" hint-size="420px,300px"></dc-import>'),
  { linen: '#DCD3C4', board: '#4B5236', edgeDark: '#2E3320', edgeLight: '#9AA07A', paper: '#F4EFE3', envC: '#F1EADC', waxHi: '#D9BE84', wax: '#B8954F', waxLo: '#8C6A2C', waxInk: '#C9A866', initials: 'I G' },
  `<radialGradient id="waxg" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="{{waxHi}}"></stop><stop offset=".55" stop-color="{{wax}}"></stop><stop offset="1" stop-color="{{waxLo}}"></stop></radialGradient>`,
  `<g transform="translate(470 690) rotate(-7)" filter="url(#soft)"><path d="${cut(520, 360, 3)}" fill="{{envC}}" filter="url(#paper)"></path><path d="M0 0 L260 185 L520 0 Z" fill="{{envC}}" filter="url(#paper)" stroke="#000" stroke-opacity=".06"></path></g>`,
  `<g transform="translate(752 850)">${seal(56, 'url(#waxg)', '{{waxInk}}', '{{initials}}', 3)}</g>`);

scene('Valmont suite', 'Valmont-Flatlay',
  place(560, 960, 8, 0.95, '<dc-import name="Valmont-RSVP" paper="{{paper}}" ink="{{ink}}" hint-size="420px,300px"></dc-import>') +
  place(150, 860, -6, 0.9, '<dc-import name="Valmont-Details" card="{{card}}" cream="{{cream}}" hint-size="420px,560px"></dc-import>') +
  `<div style="position:absolute;left:180px;top:120px;transform:rotate(-2.5deg) scale(1.18);transform-origin:0 0">` +
    `<div style="filter:drop-shadow(1px 2px 1.5px rgba(40,25,10,.35)) drop-shadow(14px 18px 14px rgba(40,25,10,.26))"><dc-import name="Valmont-Invitation" paper="{{paper}}" ink="{{ink}}" hint-size="500px,700px"></dc-import></div>` +
    `<div style="position:absolute;left:-20px;top:350px"><dc-import name="Valmont-Vellum" ink="{{ink}}" hint-size="540px,160px"></dc-import></div>` +
    `<svg width="200" height="200" viewBox="-100 -100 200 200" style="position:absolute;left:150px;top:330px;overflow:visible" aria-hidden="true"><defs>${F.wax()}${F.waxpress()}<radialGradient id="waxv" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="{{waxHi}}"></stop><stop offset=".55" stop-color="{{wax}}"></stop><stop offset="1" stop-color="{{waxLo}}"></stop></radialGradient></defs>${seal(54, 'url(#waxv)', '{{waxInk}}', '{{initials}}', 8)}</svg>` +
  `</div>`,
  { linen: '#D8CDBE', paper: '#F4EEE3', ink: '#4A1C24', card: '#4A1C24', cream: '#F2E8DA', waxHi: '#7A2533', wax: '#5A1A26', waxLo: '#360E15', waxInk: '#7A2533', initials: 'C E' });

console.log('Made Hartwell, Oliveraie and Valmont designs.');
