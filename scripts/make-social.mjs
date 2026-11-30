// Makes the Instagram & Pinterest kit in social-kit/: profile picture, feed posts,
// story highlight covers, Pinterest pins and a preview of the Instagram grid.
// Run:  npm run social   (run `npm run pins` first if you changed a design)
import { readFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const kit = join(root, 'social-kit');
const pins = join(root, 'src', 'pins');
for (const d of ['', 'instagram-posts', 'instagram-highlights', 'pinterest-pins']) mkdirSync(join(kit, d), { recursive: true });

const FONTS = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=Monsieur+La+Doulaise&family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&display=swap';
const C = { ivory: '#F7F2EA', linen: '#EFE7DA', bordeaux: '#5A1E29', cream: '#F2E8DA', ink: '#2E2522', taupe: '#8C7356' };
const GOLD = 'color:#DCC088;text-shadow:0 1px 0 rgba(0,0,0,0.25)';
const img = (suite) => 'data:image/jpeg;base64,' + readFileSync(join(pins, `${suite}.jpg`)).toString('base64');

// Gold laurel wreath (two branches).
const leaf = (cx, cy, rx, ry, rot) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="url(#g)"></ellipse>`;
const branch = `<path d="M100 140 C 50 135, 25 100, 30 50" fill="none" stroke="url(#g)" stroke-width="2"></path>` +
  [[34, 62, 10, 4.5, -70], [34, 84, 10, 4.5, -50], [42, 104, 10, 4.5, -35], [56, 120, 10, 4.5, -18], [74, 131, 10, 4.5, -4], [22, 74, 9, 4, -110], [26, 98, 9, 4, -130], [40, 120, 9, 4, -150]].map((a) => leaf(...a)).join('');
const laurel = (w) => `<svg width="${w}" height="${w * 0.75}" viewBox="0 0 200 150" aria-hidden="true"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9A7643"/><stop offset="0.38" stop-color="#E4CC94"/><stop offset="0.62" stop-color="#A9854C"/><stop offset="1" stop-color="#DCC088"/></linearGradient></defs><g>${branch}</g><g transform="translate(200 0) scale(-1 1)">${branch}</g></svg>`;

const page = (w, h, bg, body) => `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}">
<style>html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}body{background:${bg};font-family:'Libre Caslon Text',Georgia,serif;color:${C.ink}}
.script{font-family:'Monsieur La Doulaise',cursive;line-height:1}.caps{letter-spacing:.32em;text-transform:uppercase;font-weight:700}
.center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}</style></head><body>${body}</body></html>`;

// ---------- the images ----------
const profile = page(1080, 1080, C.bordeaux, `<div class="center">
  <div style="position:relative;width:700px;height:700px">
    <div style="position:absolute;left:0;top:175px">${laurel(700)}</div>
    <div class="script" style="position:absolute;left:0;right:0;top:150px;font-size:230px;line-height:1.3;${GOLD}">L M</div>
  </div></div>`);

const photo = (suite) => page(1080, 1350, C.linen, `<div style="position:absolute;inset:0;background:url(${img(suite)}) center 40%/cover"></div>`);

const intro = page(1080, 1350, C.bordeaux, `<div class="center" style="gap:34px;color:${C.cream}">
  ${laurel(300)}
  <div class="script" style="font-size:150px;${GOLD}">Lettres de Manam</div>
  <div class="caps" style="font-size:22px;color:${C.cream}">Wedding invitations</div>
  <div style="font-size:30px;font-style:italic;color:${C.cream}">inspired by Paris &amp; London</div>
  <div style="width:80px;height:1px;background:#C49A52;margin:20px 0"></div>
  <div style="font-size:24px;line-height:1.7;max-width:720px;color:${C.cream}">Calligraphy, deckle-edged paper,<br>wax seals and silk ribbon.</div></div>`);

const how = page(1080, 1350, C.ivory, `<div class="center" style="gap:46px;padding:0 120px">
  <div class="script" style="font-size:110px;color:${C.bordeaux}">Comment ça marche</div>
  <div class="caps" style="font-size:20px;color:${C.taupe};margin-top:-20px">How it works</div>
  ${[['I.', 'Choose your suite', 'Ten collections, each in three colourways'], ['II.', 'See it with your names', 'Type your names, date and venues and watch your invitation appear live'], ['III.', 'Printed or digital', 'Sent to your door, or as files in your inbox within minutes']]
    .map(([n, t, d]) => `<div style="width:100%;border-top:1px solid #CDBBA6;padding-top:26px;display:flex;flex-direction:column;gap:8px">
      <div style="font-family:'Cormorant Garamond',serif;font-size:34px;color:${C.taupe}">${n}</div>
      <div style="font-family:'Cormorant Garamond',serif;font-size:52px;line-height:1.1">${t}</div>
      <div style="font-size:24px;color:#4E443B">${d}</div></div>`).join('')}
  <div class="caps" style="font-size:18px;color:${C.bordeaux}">Link in bio</div></div>`);

const quote = page(1080, 1350, C.linen, `<div class="center" style="gap:40px;padding:0 130px">
  <div style="font-size:120px;color:#C49A52;font-family:'Cormorant Garamond',serif;line-height:.6">“</div>
  <div style="font-family:'Cormorant Garamond',serif;font-size:72px;line-height:1.2;font-style:italic">Every love story deserves a beautiful first word.</div>
  <div class="script" style="font-size:80px;color:${C.bordeaux}">Lettres de Manam</div></div>`);

const digital = page(1080, 1350, C.ivory, `<div style="position:absolute;left:0;top:0;width:1080px;height:760px;background:url(${img('belle')}) center 30%/cover"></div>
  <div style="position:absolute;left:0;top:760px;width:1080px;height:590px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;text-align:center">
  <div class="caps" style="font-size:20px;color:${C.taupe}">Printed or digital</div>
  <div style="font-family:'Cormorant Garamond',serif;font-size:76px;line-height:1.05">Digital files from €15</div>
  <div style="font-size:26px;color:#4E443B;line-height:1.6">A print-ready PDF and a phone version<br>for WhatsApp &amp; email, in your inbox in minutes.</div>
  <div class="caps" style="font-size:18px;color:${C.bordeaux};margin-top:10px">Link in bio</div></div>`);

const highlight = (word) => page(1080, 1920, C.bordeaux, `<div class="center"><div style="width:620px;height:620px;border-radius:50%;border:2px solid #C49A52;display:flex;align-items:center;justify-content:center">
  <div class="script" style="font-size:170px;${GOLD}">${word}</div></div></div>`);

// Posting order: the first post goes up first. Instagram shows the newest at the top.
const POSTS = [
  ['01-welcome', intro], ['02-champagne-bordeaux', photo('champagne')], ['03-maison-ivoire', photo('ivoire')],
  ['04-how-it-works', how], ['05-kensington', photo('kensington')], ['06-opera', photo('opera')],
  ['07-quote', quote], ['08-rose-antique', photo('roseantique')], ['09-chateau-sage', photo('sage')],
  ['10-digital-files', digital], ['11-signature', photo('signature')], ['12-belle-epoque-rose', photo('rose')],
  ['13-belle-epoque', photo('belle')], ['14-ashcombe', photo('ashcombe')]
];
const HIGHLIGHTS = [['suites', 'Suites'], ['digital', 'Digital'], ['how-it-works', 'Comment'], ['love-notes', 'Merci']];
const PIN_NAMES = {
  champagne: 'champagne-bordeaux-wedding-invitation-suite', ivoire: 'ivory-lace-wedding-invitation-suite', kensington: 'navy-gold-monogram-wedding-invitation',
  ashcombe: 'olive-bordeaux-country-wedding-invitation', belle: 'parisian-arch-wedding-invitation-sage', rose: 'blush-pearl-parisian-wedding-invitation',
  opera: 'bordeaux-gold-foil-wedding-invitation', signature: 'gold-monogram-minimal-wedding-invitation', roseantique: 'dusty-rose-pearl-lace-wedding-invitation', sage: 'sage-layered-pearl-wedding-invitation'
};

const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
try {
  const tab = await browser.newPage();
  const shot = async (html, w, h, file, type = 'jpeg') => {
    await tab.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
    await tab.setContent(html, { waitUntil: 'networkidle0', timeout: 60000 });
    await tab.evaluate(() => document.fonts.ready);
    await tab.screenshot({ path: file, type, ...(type === 'jpeg' ? { quality: 90 } : {}) });
  };
  await shot(profile, 1080, 1080, join(kit, 'profile-picture.png'), 'png');
  for (const [name, html] of POSTS) await shot(html, 1080, 1350, join(kit, 'instagram-posts', `${name}.jpg`));
  for (const [name, word] of HIGHLIGHTS) await shot(highlight(word), 1080, 1920, join(kit, 'instagram-highlights', `${name}.png`), 'png');
  for (const [suite, name] of Object.entries(PIN_NAMES)) copyFileSync(join(pins, `${suite}.jpg`), join(kit, 'pinterest-pins', `${name}.jpg`));

  // Preview of the Instagram grid after the first 12 posts (newest top-left).
  const grid = POSTS.slice(0, 12).reverse().map(([name]) => 'data:image/jpeg;base64,' + readFileSync(join(kit, 'instagram-posts', `${name}.jpg`)).toString('base64'));
  await shot(page(1080, 1440 + 120, '#FFFFFF', `<div style="height:120px;display:flex;align-items:center;gap:24px;padding:0 24px;font-family:-apple-system,Helvetica,sans-serif">
    <img src="data:image/png;base64,${readFileSync(join(kit, 'profile-picture.png')).toString('base64')}" style="width:84px;height:84px;border-radius:50%">
    <div><div style="font-weight:600;font-size:26px">lettresdemanam</div><div style="font-size:20px;color:#555">Lettres de Manam | Wedding Invitations</div></div></div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:3px">${grid.map((g) => `<div style="aspect-ratio:4/5;background:url(${g}) center/cover"></div>`).join('')}</div>`), 1080, 1560, join(kit, 'instagram-grid-preview.jpg'));
} finally {
  await browser.close();
}
console.log('Social kit ready in social-kit/');
