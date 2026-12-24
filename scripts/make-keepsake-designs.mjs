// Makes the guest note card and the Wish Library pieces in designs/, drawn in each suite's paper and ink.
//   node scripts/make-keepsake-designs.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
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


const ctx = { window: {}, TextEncoder };
vm.runInNewContext(readFileSync(join(root, 'src', 'qr.js'), 'utf8'), ctx);
const demoQr = ctx.window.QR.make('https://lettresdemanam.com');

/* A note for every guest: "Dear Marie," and the couple's words (handwritten notes leave the words off) */
{
  const w = 500, h = 350, c = w / 2;
  write('Note-Card', 'Note for a guest', w, h, `${frame(w, h, 14, 19)}
<circle cx="${c}" cy="50" r="19" fill="none" stroke="{{ink}}" stroke-width=".8" stroke-opacity=".7"></circle>
${T(c, 57, '{{initials}}', 19, PIN)}
<g display="{{textShow}}">
${T(c, 112, '{{guest}}', '{{guestSize}}', PIN)}
${[1, 2, 3, 4].map((i) => T(c, 122 + i * 32, `{{m${i}}}`, '{{mSize}}', PIN)).join('\n')}
${T(c, 290, '{{signOff}}', 15, SERIF, 'font-style="italic"')}
${T(c, 322, '{{names}}', 29, PIN)}
</g>`, { initials: 'É H', textShow: 'inline', guest: 'Dear Marie,', guestSize: '40', m1: 'We could not imagine', m2: 'this day without you.', m3: 'Thank you for being here.', m4: ' ', mSize: '25', signOff: 'With love,', names: 'Élise &amp; Henri' });
}

/* The Wish Library: a library card for each wish */
{
  const w = 500, h = 300;
  const rules = [0, 1, 2, 3, 4, 5].map((i) => `M30 ${122 + i * 24}H470`).join('');
  write('Wish-Card', 'Wish Library card', w, h, `<path d="M26 47H474M26 51H474" stroke="{{ink}}" stroke-width=".8"></path>
<text x="30" y="36" font-family="${CAPS}" font-size="10.5" letter-spacing="2.4" font-weight="600" fill="{{ink}}">THE WISH LIBRARY</text>
<text x="470" y="36" text-anchor="end" font-family="${CAPS}" font-size="10.5" letter-spacing="2" font-weight="600" fill="{{ink}}">{{cardTag}}</text>
<text x="30" y="88" font-family="${SERIF}" font-size="23" font-style="italic" fill="{{ink}}">{{prompt}}</text>
<path d="${rules}" stroke="{{ink}}" stroke-width=".55" stroke-opacity=".55"></path>
<path d="M62 104V266" stroke="{{ink}}" stroke-width=".55" stroke-opacity=".55"></path>
<text x="30" y="284" font-family="${CAPS}" font-size="9.5" letter-spacing="1.8" font-weight="600" fill="{{ink}}">FROM</text><path d="M72 284H276" stroke="{{ink}}" stroke-width=".6"></path>
<text x="300" y="284" font-family="${CAPS}" font-size="9.5" letter-spacing="1.8" font-weight="600" fill="{{ink}}">FILED</text><path d="M342 284H470" stroke="{{ink}}" stroke-width=".6"></path>`,
  { cardTag: 'É &amp; H · MMXXVII', prompt: 'My wish for you…' });
}

/* The sign for the table, with a QR code for wishes left online */
{
  const w = 500, h = 625, c = w / 2;
  write('Wish-Sign', 'Wish Library sign', w, h, `${frame(w, h, 18, 23)}
${T(c, 96, 'THE', 13, CAPS, 'letter-spacing="8" font-weight="600"')}
${T(c, 166, 'Wish Library', 80, PIN)}
${T(c, 202, '{{ofNames}}', 21, SERIF, 'font-style="italic"')}
${flourish(c, 228, 60)}
${['I', 'II', 'III'].map((r, i) => `<text x="${c}" y="${272 + i * 32}" text-anchor="middle" font-family="${SERIF}" font-size="22" font-style="italic" fill="{{ink}}"><tspan font-family="${CAPS}" font-size="12" font-style="normal" font-weight="600" letter-spacing="2">${r}</tspan>  {{step${i + 1}}}</text>`).join('\n')}
<rect x="${c - 58}" y="368" width="116" height="116" fill="none" stroke="{{ink}}" stroke-width=".7" stroke-opacity=".6"></rect>
<g transform="translate(${c - 48} 378) scale({{qrScale}})"><path d="{{qrPath}}" fill="{{ink}}"></path></g>
${T(c, 514, '{{shy}}', 17, SERIF, 'font-style="italic"')}
${T(c, 535, '{{scan}}', 10, CAPS, 'letter-spacing="2.4" font-weight="600"')}
${flourish(c, 562, 40)}
${T(c, 590, '{{dateCaps}}', 10, CAPS, 'letter-spacing="3" font-weight="600"')}`,
  { ofNames: 'of Élise &amp; Henri', step1: 'take a card', step2: 'write a wish', step3: 'file it in the drawer', qrScale: String((96 / demoQr.size).toFixed(3)), qrPath: demoQr.d,
    shy: 'Far away, or a little shy?', scan: 'SCAN TO LEAVE A WISH ONLINE', dateCaps: 'THE FOURTEENTH OF AUGUST · MMXXVII' });
}

/* Six divider cards with a tab, so wishes can be sorted in any box (one page each; the tab moves along) */
{
  const w = 500, h = 340;
  const edge = 'M2 338V60H{{tx0}}C{{tx0}} 44 {{tx1}} 30 {{tx1}} 30H{{tx2}}C{{tx2}} 30 {{tx3}} 44 {{tx3}} 60H498V338Z';
  write('Wish-Dividers', 'Wish Library divider card', w, h, `<path d="${edge}" fill="{{paper}}" stroke="{{ink}}" stroke-width="1"></path>
<path d="M14 326V72H486V326Z" fill="none" stroke="{{ink}}" stroke-width=".5" stroke-opacity=".55"></path>
<text x="{{tcx}}" y="52" text-anchor="middle" font-family="${CAPS}" font-size="12" letter-spacing="2.2" font-weight="600" fill="{{ink}}">{{tab}}</text>
${T(250, 108, 'THE WISH LIBRARY', 10, CAPS, 'letter-spacing="3" font-weight="600"')}
${T(250, 196, '{{title}}', 58, PIN)}
${flourish(250, 230, 46)}
${T(250, 266, '{{sub}}', 21, SERIF, 'font-style="italic"')}
${T(250, 308, '{{tag}}', 9.5, CAPS, 'letter-spacing="2.4" font-weight="600"')}`,
  { tab: 'WISHES', title: 'Wishes', sub: 'for the years ahead', tag: 'É &amp; H · MMXXVII', tx0: '28', tx1: '42', tx2: '154', tx3: '168', tcx: '98' });
}

/* The wedding party portrait (8 × 10 in): the drawing itself is made by the live preview from the couple's party list */
{
  const w = 500, h = 625, c = w / 2;
  const actx = { window: {} };
  vm.runInNewContext(readFileSync(join(root, 'src', 'attire-art.js'), 'utf8'), actx);
  const AA = actx.window.AttireArt, demo = AA.party({ colours: ['#A9B596', '#6E7A50', '#E3D2B4', '#C2A064'], maids: 3, men: 3, groomSuit: '#EDE6D6' });
  write('Party-Portrait', 'Wedding party portrait', w, h, `${frame(w, h, 18, 23)}
${T(c, 96, '{{names}}', 52, PIN)}
${T(c, 128, '{{dateCaps}}', 10, CAPS, 'letter-spacing="3" font-weight="600"')}
${flourish(c, 150, 56)}
{{partyRaw}}
{{swatchRaw}}`, { names: 'Élise &amp; Henri', dateCaps: 'THE FOURTEENTH OF AUGUST · MMXXVII',
    partyRaw: ' ', swatchRaw: ' ' }); // the live preview draws both
}

console.log('Made Note-Card, Wish-Card, Wish-Sign, Wish-Dividers and Party-Portrait.');
