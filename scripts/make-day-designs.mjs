// Makes the wedding-day pieces and the addressed envelope in designs/:
//   Day-Menu (4 × 9 in), Day-Table (5 × 7 in, one per table), Day-Place (3.5 × 2.5 in, one per guest),
//   Day-Seating (16 × 24 in seating chart), Envelope-Address (7.25 × 5.25 in, one per guest).
// One design each, drawn in every suite's paper and ink (src/catalog.js → designProps).
//   node scripts/make-day-designs.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CAPS = "'Cormorant SC', 'Cormorant Garamond', Georgia, serif", SERIF = "'Cormorant Garamond', Georgia, serif", PIN = "'Pinyon Script', cursive";
const T = (x, y, hole, size, fam, extra = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-family="${fam}" font-size="${size}" fill="{{ink}}" ${extra}>${hole}</text>`;
// A small flourish: a fine rule with a diamond in the middle.
const flourish = (cx, y, w = 60) => `<g stroke="{{ink}}" stroke-width=".8" fill="none" opacity=".75"><path d="M${cx - w} ${y}H${cx - 7}M${cx + 7} ${y}H${cx + w}"></path><path d="M${cx} ${y - 4}L${cx + 4} ${y}L${cx} ${y + 4}L${cx - 4} ${y}Z" fill="{{ink}}"></path></g>`;
const frame = (w, h, a = 18, b = 23) => `<rect x="${a}" y="${a}" width="${w - 2 * a}" height="${h - 2 * a}" fill="none" stroke="{{ink}}" stroke-opacity=".45" stroke-width=".8"></rect><rect x="${b}" y="${b}" width="${w - 2 * b}" height="${h - 2 * b}" fill="none" stroke="{{ink}}" stroke-opacity=".22" stroke-width=".5"></rect>`;

function write(name, title, w, h, inner, props) {
  const body = `<div style="width:${w}px;height:${h}px;position:relative;background:{{paper}}">
<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" style="position:absolute;inset:0">
${inner}
</svg>
</div>`;
  const p = {};
  for (const [k, v] of Object.entries({ paper: '#F7F3EA', ink: '#4A1C24', ...props })) p[k] = { editor: /^#/.test(v) ? 'color' : 'text', default: v };
  p.$preview = { width: w, height: h };
  const json = JSON.stringify(p).replace(/&/g, '&amp;').replace(/'/g, '&#39;');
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
}

/* Menu: up to six courses, spaced to fill the card */
{
  const w = 400, h = 900, c = w / 2;
  const courses = [1, 2, 3, 4, 5, 6].map((i) => `<g transform="translate(0 {{m${i}y}})" display="{{m${i}d}}">
${T(c, 0, `{{m${i}c}}`, 11.5, CAPS, 'letter-spacing="3.6"')}
${T(c, 27, `{{m${i}a}}`, `{{m${i}s}}`, SERIF, 'font-style="italic"')}
${T(c, 49, `{{m${i}b}}`, `{{m${i}s}}`, SERIF, 'font-style="italic"')}
</g>`).join('\n');
  const demo = [['TO BEGIN', 'Burrata, heirloom tomatoes', '& basil from the garden'], ['THE FISH', 'Line-caught sea bass', 'with beurre blanc'], ['THE MAIN', 'Slow-roasted lamb, rosemary', '& gratin dauphinois'], ['TO FINISH', 'Our wedding cake', '& summer berries']];
  const props = { namesCaps: 'ÉLISE &amp; HENRI', title: 'Menu', dateCaps: 'THE FOURTEENTH OF AUGUST · MMXXVII' };
  [1, 2, 3, 4, 5, 6].forEach((i) => {
    const d = demo[i - 1];
    Object.assign(props, { [`m${i}y`]: String(290 + (i - 1) * 118), [`m${i}d`]: d ? 'inline' : 'none', [`m${i}c`]: d ? d[0] : '', [`m${i}a`]: d ? d[1] : '', [`m${i}b`]: d ? d[2] : '', [`m${i}s`]: '18' });
  });
  write('Day-Menu', 'Menu card', w, h, `${frame(w, h)}
${T(c, 92, '{{namesCaps}}', 11.5, CAPS, 'letter-spacing="4"')}
${T(c, 182, '{{title}}', 70, PIN)}
${flourish(c, 214)}
${courses}
${flourish(c, 812, 40)}
${T(c, 850, '{{dateCaps}}', 10, CAPS, 'letter-spacing="3"')}`, props);
}

/* Table number: one card per table */
{
  const w = 500, h = 700, c = w / 2;
  write('Day-Table', 'Table number', w, h, `${frame(w, h)}
${T(c, 250, '{{tableKicker}}', 17, CAPS, 'letter-spacing="9"')}
${T(c, 390, '{{tableWord}}', '{{tableSize}}', PIN)}
${flourish(c, 450, 70)}
${T(c, 590, '{{names}}', 30, PIN)}
${T(c, 625, '{{dateCaps}}', 10, CAPS, 'letter-spacing="3"')}`,
  { tableKicker: 'TABLE', tableWord: 'One', tableSize: '120', names: 'Élise &amp; Henri', dateCaps: 'THE FOURTEENTH OF AUGUST · MMXXVII' });
}

/* Place card: one per guest */
{
  const w = 350, h = 250, c = w / 2;
  write('Day-Place', 'Place card', w, h, `${frame(w, h, 12, 16)}
${T(c, 128, '{{guest}}', '{{guestSize}}', PIN)}
${flourish(c, 160, 34)}
${T(c, 196, '{{tableLine}}', 11, CAPS, 'letter-spacing="3.6"')}`,
  { guest: 'Marie Laurent', guestSize: '42', tableLine: 'TABLE THREE' });
}

/* Seating chart: up to twelve tables of twelve, in three columns */
{
  const w = 600, h = 900, c = w / 2;
  const xs = [110, 300, 490];
  const slots = Array.from({ length: 12 }, (_, i) => {
    const x = xs[i % 3], y = 262 + Math.floor(i / 3) * 160;
    const names = Array.from({ length: 12 }, (_, j) => `<text x="${x}" y="${y + 22 + j * 11.4}" text-anchor="middle" font-family="${SERIF}" font-size="{{t${i + 1}s}}" font-style="italic" fill="{{ink}}">{{t${i + 1}n${j + 1}}}</text>`).join('');
    return `<g display="{{t${i + 1}d}}"><text x="${x}" y="${y}" text-anchor="middle" font-family="${CAPS}" font-size="11.5" letter-spacing="3" fill="{{ink}}">{{t${i + 1}h}}</text>${names}</g>`;
  }).join('\n');
  const props = { namesCaps: 'ÉLISE &amp; HENRI', title: 'Find your seat', dateCaps: 'THE FOURTEENTH OF AUGUST · MMXXVII' };
  const demoNames = ['Marie Laurent', 'Luc Laurent', 'Sophie Martin', 'Paul Martin', 'Claire Dubois', 'Hugo Bernard', 'Anna Rossi', 'Tom Clarke'];
  for (let i = 1; i <= 12; i++) {
    props[`t${i}d`] = i <= 6 ? 'inline' : 'none';
    props[`t${i}h`] = 'TABLE ' + ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE'][i - 1];
    props[`t${i}s`] = '11.5';
    for (let j = 1; j <= 12; j++) props[`t${i}n${j}`] = i <= 6 && j <= 8 ? demoNames[(i + j) % demoNames.length] : '';
  }
  write('Day-Seating', 'Seating chart', w, h, `${frame(w, h, 20, 26)}
${T(c, 92, '{{namesCaps}}', 12, CAPS, 'letter-spacing="4.5"')}
${T(c, 166, '{{title}}', 58, PIN)}
${flourish(c, 196, 70)}
${T(c, 222, '{{dateCaps}}', 10, CAPS, 'letter-spacing="3"')}
${slots}`, props);
}

/* Addressed envelope: the guest's names in calligraphy, the address beneath */
{
  const w = 725, h = 525, c = w / 2;
  const lines = [1, 2, 3, 4].map((i) => T(c + 40, 282 + i * 30, `{{a${i}}}`, 21, SERIF, 'font-style="italic"')).join('');
  write('Envelope-Address', 'Addressed envelope', w, h, `<g class="decor"><path d="M0 0L${c} ${h * 0.46}L${w} 0" fill="none" stroke="#000" stroke-opacity=".07" stroke-width="1.2"></path><rect width="${w}" height="${h}" fill="none" stroke="#000" stroke-opacity=".08"></rect></g>
${T(c + 40, 280, '{{guest}}', '{{guestSize}}', PIN)}
${lines}`,
  { guest: 'Monsieur &amp; Madame Laurent', guestSize: '46', a1: '12 Rue des Lilas', a2: '75005 Paris', a3: 'France', a4: '' });
}

console.log('Made Day-Menu, Day-Table, Day-Place, Day-Seating and Envelope-Address.');
