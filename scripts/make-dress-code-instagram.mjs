// Instagram carousel: the dress code guide, six slides of 1080 × 1350 (4:5).
// Same drawings as the printed card (src/attire-art.js); the last slide shows the real card from the print renderer.
//   node scripts/make-dress-code-instagram.mjs
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import vm from 'node:vm';
import puppeteer from 'puppeteer';
import { renderOrder } from '../server/render.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'social-kit', 'instagram-posts', 'dress-code-guide');
mkdirSync(out, { recursive: true });
const ctx = { window: {} };
vm.runInNewContext(readFileSync(join(root, 'src', 'attire-art.js'), 'utf8'), ctx);
const A = ctx.window.AttireArt;
const person = (code, cols, i) => A.figures(code, cols.map(A.colourOf), '#3A2A24').split(/(?=<g transform="translate\(\d+ \d+\)">)/)[i].replace(/^<g transform="[^"]+">/, '<g>');
const at = (x, y, g) => `<g transform="translate(${x} ${y})">${g}</g>`;

// [code, paper tint, colours, woman, man, distance, for her, for him, a tip]
const CODES = [
  ['blacktie', '#EFEBDD', ['champagne', 'emerald', 'navy', 'gold'], 2, 1, 84, 'a floor-length gown', 'a dinner jacket & bow tie', 'the most formal evening of all'],
  ['formal', '#E9EDEE', ['dustyblue', 'champagne', 'navy', 'dustyblue'], 0, 3, 76, 'a long dress or an elegant midi', 'a dark suit & tie', 'polished, but no bow tie needed'],
  ['cocktail', '#F3E9E0', ['champagne', 'bordeaux', 'taupe', 'bordeaux'], 2, 1, 68, 'a knee-length or midi dress', 'a suit, the tie is optional', 'dressed up, ready to dance'],
  ['garden', '#ECE9EE', ['lavender', 'butter', 'gold', 'sage'], 0, 3, 76, 'a light, flowing dress', 'linen & an open collar', 'block heels: grass eats stilettos']
];
const dots = (n) => `<div class="dots">${[0, 1, 2, 3, 4, 5].map((i) => `<i class="${i === n ? 'on' : ''}"></i>`).join('')}</div>`;
const codeSlide = ([c, bg, cols, w, m, gap, her, him, tip], n) => `<section style="background-color:${bg}"><h1>${A.CODES[c].en}</h1><p class="tip">${tip}</p>
<svg class="pair" viewBox="${gap / 2 - 130} -8 260 308">${at(gap, 2, person(c, cols, m))}${person(c, cols, w)}</svg>
<div class="who"><p><b>her</b>${her}</p><p><b>him</b>${him.replace('&', '&amp;')}</p></div>${dots(n + 1)}</section>`;

// The real cards, drawn by the shop's own print renderer into the system's temporary folder.
const files = await renderOrder(root, {
  name1: 'Camille', name2: 'Louis', weddingDate: '2027-09-25', weddingTime: '16:00', ceremony: 'Château de Valmont, Île-de-France', reception: 'the Orangery',
  suiteId: 'valmont', colourId: 'bordeaux', attireCode: 'garden', attireColours: 'dustyblue,navy,champagne,sage', attireAvoid: 'white', attireNote: 'Flat shoes for the lawn', pieceIds: ['attire', 'invitation']
}, join(tmpdir(), 'lm-dress-code-post'), ['png']);
const pic = (p) => 'data:image/png;base64,' + readFileSync(files.find((f) => f.piece === p).path).toString('base64');
const linen = 'data:image/jpeg;base64,' + readFileSync(join(root, 'src', 'real-linen.jpg')).toString('base64');

const crowd = [
  at(0, 0, person('garden', ['lavender', 'butter', 'gold', 'sage'], 0)),
  at(92, 2, person('cocktail', ['champagne', 'bordeaux', 'taupe', 'bordeaux'], 1)),
  at(277, 2, person('blacktie', ['champagne', 'emerald', 'navy', 'gold'], 1)),
  at(365, 0, person('formal', ['champagne', 'dustyblue', 'navy', 'gold'], 2)),
  at(184, 0, person('blacktie', ['champagne', 'emerald', 'navy', 'gold'], 2))
].join('');
const cover = `<section style="background-color:#F3ECDD"><p class="k">THE WEDDING GUEST’S GUIDE</p><h1 class="big">What do I wear?</h1>
<svg class="row" viewBox="-52 -8 474 308">${crowd}</svg><p class="sub">four dress codes, explained</p>${dots(0)}</section>`;
const last = `<section class="table"><h1 class="end">Let the invitation say it</h1>
<img src="${pic('invitation')}" style="left:105px;top:236px;transform:rotate(-5deg);filter:brightness(1.08) saturate(1.5) drop-shadow(8px 16px 18px rgba(70,45,25,.36))"><img src="${pic('attire')}" style="left:480px;top:536px;transform:rotate(4deg);filter:drop-shadow(8px 16px 20px rgba(70,45,25,.42))">
<p class="brand">LETTRES DE MANAM</p>${dots(5)}</section>`;

const html = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pinyon+Script&family=Cormorant+Garamond:ital,wght@1,500&family=Cormorant+SC:wght@600&display=swap">
<style>*{box-sizing:border-box;margin:0}body{width:1080px;color:#4A1C24}section{position:relative;width:1080px;height:1350px;overflow:hidden;text-align:center}
section:before{content:"";position:absolute;inset:0;background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.6),rgba(255,255,255,0) 60%)}section>*{position:absolute;left:0;width:100%}
.table{background:#EADFCC url(${linen}) center/cover;background-blend-mode:multiply}
h1{top:64px;font:400 150px/1.15 'Pinyon Script',cursive}h1.big{top:132px;font-size:138px}h1.end{top:52px;font-size:112px}
.k{top:80px;font:600 27px 'Cormorant SC',serif;letter-spacing:.3em;text-indent:.3em}.sub,.tip{font:italic 500 40px 'Cormorant Garamond',serif;color:#6b4540}.tip{top:236px}.sub{top:1212px}
.pair{top:306px;height:800px}.row{top:344px;left:40px!important;width:1000px!important;height:830px;overflow:visible}
.who{top:1126px;display:flex;justify-content:center;gap:60px}.who p{width:430px;font:italic 500 37px/1.15 'Cormorant Garamond',serif}.who b{display:block;font:400 54px/1 'Pinyon Script',cursive;margin-bottom:4px}
section img{width:470px;height:658px}.brand{top:1228px;font:600 30px 'Cormorant SC',serif;letter-spacing:.36em;text-indent:.36em}
.dots{bottom:36px;display:flex;gap:12px;justify-content:center}.dots i{width:9px;height:9px;border-radius:50%;border:1.4px solid #4A1C24;opacity:.55}.dots .on{background:#4A1C24;opacity:1}</style>
<svg width="0" height="0" style="position:absolute"><defs>${A.defs()}</defs></svg>${cover}${CODES.map(codeSlide).join('')}${last}`;

const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1080, height: 1350, deviceScaleFactor: 1.5 });
await page.setContent(html, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
let n = 1;
for (const s of await page.$$('section')) await s.screenshot({ path: join(out, `dress-code-${n++}.jpg`), type: 'jpeg', quality: 93 });
await browser.close();
console.log('Made 6 slides in social-kit/instagram-posts/dress-code-guide/');
