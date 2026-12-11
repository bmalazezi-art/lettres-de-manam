// Makes designs/Attire-Card.dc.html: the printed dress code card (5 × 7 in), one design for every suite.
// The people are drawn by src/attire-art.js, the same drawings the Digital Letters use.
// All four dress codes are in the file; the live preview shows the one the couple chose.
//   node scripts/make-attire-design.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { window: {} };
vm.runInNewContext(readFileSync(join(root, 'src', 'attire-art.js'), 'utf8'), ctx);
const A = ctx.window.AttireArt;

const W = 500, H = 700, c = W / 2;
const CAPS = "'Cormorant SC', 'Cormorant Garamond', Georgia, serif", SERIF = "'Cormorant Garamond', Georgia, serif", PIN = "'Pinyon Script', cursive";
const T = (y, hole, size, fam, extra = '') => `<text x="${c}" y="${y}" text-anchor="middle" font-family="${fam}" font-size="${size}" fill="{{ink}}" ${extra}>${hole}</text>`;

const groups = Object.keys(A.CODES).map((code) => {
  const show = { blacktie: '{{showBlacktie}}', formal: '{{showFormal}}', cocktail: '{{showCocktail}}', garden: '{{showGarden}}' }[code];
  return `<g display="${show}">${A.figures(code, ['{{f1}}', '{{f2}}', '{{f3}}', '{{f4}}'], '{{lineInk}}')}</g>`;
}).join('\n');
const swatches = [1, 2, 3, 4, 5, 6].map((i) => `<circle cx="{{s${i}x}}" cy="566" r="13" fill="{{c${i}}}" stroke="{{ink}}" stroke-opacity=".35" stroke-width=".8" display="{{s${i}d}}" filter="url(#wash)"></circle>`).join('');

const closeTags = (h) => h.replace(/<(\w+)([^<>]*?)\/>/g, '<$1$2></$1>');
const body = closeTags(`<div style="width:${W}px;height:${H}px;position:relative;background:{{paper}}">
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position:absolute;inset:0">
<defs>${A.defs()}</defs>
<rect x="20" y="20" width="${W - 40}" height="${H - 40}" fill="none" stroke="{{ink}}" stroke-opacity=".45" stroke-width=".8"></rect>
<rect x="25" y="25" width="${W - 50}" height="${H - 50}" fill="none" stroke="{{ink}}" stroke-opacity=".25" stroke-width=".5"></rect>
${T(72, '{{kicker}}', 11.5, CAPS, 'letter-spacing="4"')}
${T(126, '{{title}}', 50, PIN)}
${T(170, '{{codeName}}', 17, CAPS, 'letter-spacing="5"')}
${T(196, '{{codeLine}}', '{{codeLineSize}}', SERIF, 'font-style="italic"')}
<g transform="translate(30 222)">
${groups}
</g>
${swatches}
${T(606, '{{paletteLine}}', '{{paletteSize}}', SERIF, 'font-style="italic"')}
${T(640, '{{avoidLine}}', '{{avoidSize}}', CAPS, 'letter-spacing="2.2"')}
${T(664, '{{noteLine}}', '{{noteSize}}', SERIF, 'font-style="italic"')}
</svg>
</div>`);

const props = {
  paper: '#F7F3EA', ink: '#4A1C24', lineInk: '#3A2A24', kicker: 'WHAT TO WEAR', title: 'Dress Code',
  codeName: 'BLACK TIE', codeLine: A.CODES.blacktie.lineEn, codeLineSize: '16',
  showBlacktie: 'inline', showFormal: 'none', showCocktail: 'none', showGarden: 'none',
  f1: '#E3D2B4', f2: '#A9B596', f3: '#6E7A50', f4: '#C9A0A0',
  c1: '#E3D2B4', c2: '#A9B596', c3: '#6E7A50', c4: '#C9A0A0', c5: '#9DB1C6', c6: '#25304A',
  s1x: '160', s2x: '196', s3x: '232', s4x: '268', s5x: '304', s6x: '340',
  s1d: 'inline', s2d: 'inline', s3d: 'inline', s4d: 'inline', s5d: 'inline', s6d: 'inline',
  paletteLine: 'Champagne, sage, olive, dusty rose, dusty blue & navy', paletteSize: '15',
  avoidLine: 'KINDLY AVOID WHITE &amp; IVORY', avoidSize: '11', noteLine: 'Comfortable shoes for the garden', noteSize: '14'
};
const p = {};
for (const [k, v] of Object.entries(props)) p[k] = { editor: /^#/.test(v) ? 'color' : 'text', default: v };
p.$preview = { width: W, height: H };
const json = JSON.stringify(p).replace(/&/g, '&amp;').replace(/'/g, '&#39;');
writeFileSync(join(root, 'designs', 'Attire-Card.dc.html'), `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<title>Dress code card</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pinyon+Script&amp;family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&amp;family=Cormorant+SC:wght@500&amp;display=swap">
<style>body{margin:0}</style>
</helmet>
${body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='${json}'>
class Component extends DCLogic {}
</script>
</body>
</html>
`);
console.log('Made designs/Attire-Card.dc.html');
