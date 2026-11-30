// Makes a 9:16 TikTok / Reels video in social-kit/tiktok/ from the suite pictures.
// Silent on purpose: add a trending sound inside TikTok (licensed music, more reach).
// Run:  npm run tiktok
import { readFileSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'social-kit', 'tiktok');
const tmp = join(out, 'frames');
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });

const W = 1350, H = 2400; // drawn a little larger, so the slow zoom stays sharp
const img = (s) => 'data:image/jpeg;base64,' + readFileSync(join(root, 'src', 'pins', `${s}.jpg`)).toString('base64');
const FONTS = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;1,400&family=Monsieur+La+Doulaise&family=Montserrat:wght@600;700&display=swap';

// TikTok-style caption: white box, bold black text.
const caption = (text, top = 330) => `<div style="position:absolute;left:0;right:0;top:${top}px;display:flex;justify-content:center;padding:0 110px">
  <div style="background:#fff;color:#111;font-family:Montserrat,Helvetica,sans-serif;font-weight:700;font-size:74px;line-height:1.22;text-align:center;padding:22px 36px;border-radius:26px;box-shadow:0 10px 30px rgba(0,0,0,.18)">${text}</div></div>`;
const photo = (suite, text, pos = 'center', zoom = 1) => `<div style="position:absolute;inset:0;background:url(${img(suite)}) ${pos}/${zoom === 1 ? 'cover' : zoom * 100 + '% auto'} no-repeat #EFE7DA"></div>${caption(text)}`;
const plain = (bg, text) => `<div style="position:absolute;inset:0;background:${bg}"></div>${caption(text, 980)}`;

const laurel = (() => {
  const leaf = (cx, cy, rx, ry, r) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${cx} ${cy})" fill="#D9BC7E"/>`;
  const b = `<path d="M100 140 C 50 135, 25 100, 30 50" fill="none" stroke="#D9BC7E" stroke-width="2"/>` +
    [[34, 62, 10, 4.5, -70], [34, 84, 10, 4.5, -50], [42, 104, 10, 4.5, -35], [56, 120, 10, 4.5, -18], [74, 131, 10, 4.5, -4], [22, 74, 9, 4, -110], [26, 98, 9, 4, -130], [40, 120, 9, 4, -150]].map((a) => leaf(...a)).join('');
  return `<svg width="520" height="390" viewBox="0 0 200 150"><g>${b}</g><g transform="translate(200 0) scale(-1 1)">${b}</g></svg>`;
})();
const endCard = `<div style="position:absolute;inset:0;background:#5A1E29;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px;text-align:center;color:#F2E8DA">
  ${laurel}
  <div style="font-family:'Monsieur La Doulaise',cursive;font-size:150px;line-height:1.25;color:#DCC088;margin-top:-60px">Lettres de Manam</div>
  <div style="font-family:'Cormorant Garamond',serif;font-style:italic;font-size:70px;line-height:1.3">type your names,<br>see your invitation live</div>
  <div style="font-family:Montserrat,sans-serif;font-weight:600;letter-spacing:.3em;font-size:44px;margin-top:30px">LINK IN BIO ✉︎</div></div>`;

// [file, seconds, html]
const SCENES = [
  ['01', 2.4, plain('linear-gradient(180deg,#F1F1F1,#DADADA)', 'him: “babe… can’t we just send the invitation on WhatsApp?” 🙂')],
  ['02', 1.9, photo('opera', 'me, planning a wedding fit for a duchess:', 'center 45%')],
  ['03', 1.35, photo('champagne', 'wax seal with our initials ✔︎', '8% 78%', 2.3)],
  ['04', 1.35, photo('opera', 'names in real gold foil ✔︎', '40% 42%', 1.7)],
  ['05', 1.35, photo('roseantique', 'pearls. obviously. ✔︎', 'center 40%')],
  ['06', 1.35, photo('kensington', 'calligraphy like a royal decree ✔︎', '30% 45%', 1.6)],
  ['07', 1.35, photo('ivoire', 'lace, silk & satin ✔︎', 'center')],
  ['08', 2.1, photo('signature', 'guests keeping it on the fridge for 10 years ✔︎', 'center 40%')],
  ['09', 2.0, plain('linear-gradient(180deg,#F1F1F1,#DADADA)', 'him: “…ok fine. this is better.” 😌')],
  ['10', 2.8, endCard]
];

const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  for (const [name, , html] of SCENES) {
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}">
      <style>html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}</style></head><body style="position:relative">${html}</body></html>`, { waitUntil: 'networkidle0', timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(tmp, `${name}.png`) });
  }
} finally {
  await browser.close();
}

// Each picture becomes a short clip with a slow zoom; then all clips are joined with quick cuts.
const FPS = 30;
const list = [];
for (const [name, secs] of SCENES) {
  const frames = Math.round(secs * FPS);
  const clip = join(tmp, `${name}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-i', join(tmp, `${name}.png`),
    '-vf', `zoompan=z='1+0.06*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1080x1920:fps=${FPS},format=yuv420p`,
    '-frames:v', String(frames), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', clip]);
  list.push(`file '${clip}'`);
}
writeFileSync(join(tmp, 'list.txt'), list.join('\n'));
const video = join(out, 'lettres-de-manam-tiktok.mp4');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(tmp, 'list.txt'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', video]);
// A cover image for TikTok (the gold-foil scene).
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(tmp, '02.png'), '-vf', 'scale=1080:1920', join(out, 'cover.jpg')]);
console.log('Video ready:', video);
