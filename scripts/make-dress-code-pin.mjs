// Pinterest pin: "What to wear to the wedding", a guide to the four dress codes. 1000 × 1500, saved at double size.
// Uses the same drawings as the printed dress code card (src/attire-art.js).
//   node scripts/make-dress-code-pin.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import puppeteer from 'puppeteer';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { window: {} };
vm.runInNewContext(readFileSync(join(root, 'src', 'attire-art.js'), 'utf8'), ctx);
const A = ctx.window.AttireArt;
// [code, its four drawing colours, two lines of advice, which woman and man to draw, how far apart]
const CELLS = [
  ['blacktie', ['champagne', 'emerald', 'navy', 'gold'], 'floor-length gowns', 'dinner jacket & bow tie', 2, 1, 82],
  ['formal', ['dustyblue', 'champagne', 'navy', 'dustyblue'], 'long or elegant midi', 'dark suit & tie', 0, 3, 74],
  ['cocktail', ['champagne', 'bordeaux', 'taupe', 'bordeaux'], 'knee-length or midi', 'suit, tie optional', 2, 1, 66],
  ['garden', ['lavender', 'butter', 'gold', 'sage'], 'light, flowing dresses', 'linen & open collars', 0, 3, 74]
];
const person = (code, cols, i) => A.figures(code, cols.map(A.colourOf), '#3A2A24').split(/(?=<g transform="translate\(\d+ \d+\)">)/)[i].replace(/^<g transform="[^"]+">/, '<g>');
const cell = ([code, cols, a, b, w, m, gap]) => `<div class="cell"><svg viewBox="${gap / 2 - 100} -8 200 308"><g transform="translate(${gap} 2)">${person(code, cols, m)}</g><g>${person(code, cols, w)}</g></svg>
<h2>${A.CODES[code].en}</h2><p>${a.replace('&', '&amp;')}<br>${b.replace('&', '&amp;')}</p></div>`;
const html = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pinyon+Script&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,500&family=Cormorant+SC:wght@500;600&display=swap">
<style>*{box-sizing:border-box}body{margin:0;width:1000px;height:1500px;background:#F6F0E4;color:#4A1C24;text-align:center;position:relative;overflow:hidden}
.grain{position:absolute;inset:0;width:100%;height:100%;opacity:.5;mix-blend-mode:multiply}
.frame{position:absolute;inset:26px;border:1.5px solid rgba(74,28,36,.5)}.frame:after{content:"";position:absolute;inset:7px;border:.8px solid rgba(74,28,36,.28)}
.k{position:absolute;top:62px;width:100%;font:600 25px 'Cormorant SC',serif;letter-spacing:.34em;text-indent:.34em}
h1{position:absolute;top:106px;width:100%;margin:0;font:400 128px/1.1 'Pinyon Script',cursive}
.grid{position:absolute;top:268px;left:70px;right:70px;display:grid;grid-template-columns:1fr 1fr;gap:16px 0}
.cell svg{height:434px;width:100%;display:block;overflow:visible}.cell h2{margin:12px 0 0;font:600 38px/1 'Cormorant SC',serif;letter-spacing:.1em}.cell p{margin:6px 0 0;font:italic 500 27px/1.12 'Cormorant Garamond',serif;color:#5c3a38}
.b{position:absolute;bottom:52px;width:100%;font:600 24px 'Cormorant SC',serif;letter-spacing:.26em;text-indent:.26em}</style>
<svg width="0" height="0" style="position:absolute"><defs>${A.defs()}</defs></svg><svg class="grain"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3"/><feColorMatrix values="0 0 0 0 .45 0 0 0 0 .36 0 0 0 0 .28 0 0 0 .16 0"/></filter><rect width="100%" height="100%" filter="url(#g)"/></svg>
<div class="frame"></div><div class="k">THE GUEST’S GUIDE</div><h1>What to Wear</h1><div class="grid">${CELLS.map(cell).join('')}</div><div class="b">LETTRES DE MANAM</div>`;
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1000, height: 1500, deviceScaleFactor: 2 });
await page.setContent(html, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
const file = join(root, 'social-kit', 'pinterest-pins', 'what-to-wear-wedding-dress-code-guide.jpg');
await page.screenshot({ path: file, type: 'jpeg', quality: 92 });
await browser.close();
console.log('Made', file.replace(root + '/', ''));
