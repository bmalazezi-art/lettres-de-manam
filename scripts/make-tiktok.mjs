// Makes a cinematic 9:16 film for TikTok / Reels in social-kit/tiktok/ (never committed to git).
// Sound design only, no music: wax-seal thud, paper, soft keystrokes, air.
// Needs the website running (npm run dev). Run:  npm run tiktok
//   BASE_URL=http://localhost:4321 npm run tiktok   (if your site runs on another port)
import { readFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer';
import { renderDesign } from '../build.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'social-kit', 'tiktok');
const tmp = join(out, 'frames');
const BASE = process.env.BASE_URL || 'http://localhost:4321';
const FPS = 30, DURATION = 24, W = 1080, H = 1920;
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });

const pin = (s) => 'data:image/jpeg;base64,' + readFileSync(join(root, 'src', 'pins', `${s}.jpg`)).toString('base64');
const FONTS = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=Monsieur+La+Doulaise&family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&display=swap';

// ---------- typing on the real website (shown on the phone) ----------
const TYPING = [
  ['name1', 'Élise', 12.5, 0.17], ['name2', 'Henri', 13.45, 0.17],
  ['weddingDate', '2027-08-14', 14.35, 0], ['weddingTime', '17:30', 14.55, 0],
  ['ceremony', 'Château de Valmont, Paris', 14.95, 0.06]
];
const valuesAt = (t) => Object.fromEntries(TYPING.map(([id, text, start, step]) => {
  if (t < start) return [id, ''];
  if (!step) return [id, text];
  return [id, text.slice(0, Math.min(text.length, Math.floor((t - start) / step) + 1))];
}));
const keyTimes = TYPING.flatMap(([, text, start, step]) => (step ? [...text].map((_, i) => start + i * step) : [start]));

// ---------- the film's stage ----------
const leaf = (cx, cy, rx, ry, r) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${r} ${cx} ${cy})" fill="url(#lg)"/>`;
const branch = `<path d="M100 140 C 50 135, 25 100, 30 50" fill="none" stroke="url(#lg)" stroke-width="2"/>` +
  [[34, 62, 10, 4.5, -70], [34, 84, 10, 4.5, -50], [42, 104, 10, 4.5, -35], [56, 120, 10, 4.5, -18], [74, 131, 10, 4.5, -4], [22, 74, 9, 4, -110], [26, 98, 9, 4, -130], [40, 120, 9, 4, -150]].map((a) => leaf(...a)).join('');
const seal = (id, size) => `<svg id="${id}" width="${size}" height="${size}" viewBox="0 0 200 200">
  <defs>
    <filter id="${id}w" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="16" xChannelSelector="R" yChannelSelector="G"/></filter>
    <radialGradient id="${id}g" cx="36%" cy="30%" r="80%"><stop offset="0" stop-color="#F6E3B4"/><stop offset="0.45" stop-color="#C9A05A"/><stop offset="1" stop-color="#7A5A2A"/></radialGradient>
    <radialGradient id="${id}i" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#E9CC8E"/><stop offset="1" stop-color="#A9813F"/></radialGradient>
  </defs>
  <g filter="url(#${id}w)"><circle cx="100" cy="100" r="88" fill="url(#${id}g)"/></g>
  <circle cx="100" cy="100" r="62" fill="url(#${id}i)"/>
  <circle cx="100" cy="100" r="62" fill="none" stroke="#6E4F22" stroke-opacity=".45" stroke-width="3"/>
  <circle cx="99" cy="99" r="62" fill="none" stroke="#FFF2D2" stroke-opacity=".5" stroke-width="1.2"/>
  <text x="100" y="117" text-anchor="middle" font-family="'Monsieur La Doulaise', cursive" font-size="50" fill="#6E4F22" fill-opacity=".75">LM</text>
</svg>`;

function stageHtml(cardPng) {
  return `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}">
<style>
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#2A0B12}
.layer{position:absolute;inset:0}
#bg{background:radial-gradient(ellipse 80% 55% at 50% 42%, #7B2A37 0%, #4A1520 55%, #240910 100%)}
#light{background:radial-gradient(ellipse 45% 30% at 50% 50%, rgba(255,220,180,.16), rgba(255,220,180,0) 70%)}
#grain{opacity:.16;mix-blend-mode:overlay}
.cap{position:absolute;left:0;right:0;text-align:center;color:#F2E2C4;font-family:'Cormorant Garamond',serif;font-style:italic;font-size:68px;letter-spacing:.01em;text-shadow:0 2px 18px rgba(0,0,0,.35)}
.caps{font-family:'Cormorant Garamond',serif;font-style:normal;font-weight:500;letter-spacing:.42em;font-size:38px;color:#E8D3A6}
#sealWrap{position:absolute;left:${W / 2 - 290}px;top:${H / 2 - 400}px;width:580px;height:580px}
#sealShadow{position:absolute;left:${W / 2 - 250}px;top:${H / 2 + 120}px;width:500px;height:90px;border-radius:50%;background:radial-gradient(closest-side, rgba(0,0,0,.55), rgba(0,0,0,0));filter:blur(8px)}
#sealSheen{position:absolute;inset:40px;border-radius:50%;overflow:hidden;mix-blend-mode:screen}
#sealSheen div{position:absolute;inset:-50%;background:linear-gradient(110deg, rgba(255,255,255,0) 42%, rgba(255,245,220,.65) 50%, rgba(255,255,255,0) 58%)}
#stage3d{position:absolute;inset:0;perspective:2400px;display:flex;align-items:center;justify-content:center}
#card{position:relative;width:660px;height:924px;transform-style:preserve-3d}
#card img{width:100%;height:100%;display:block;filter:drop-shadow(0 40px 50px rgba(0,0,0,.45))}
#cardSheen{position:absolute;inset:0;mix-blend-mode:soft-light;background:linear-gradient(105deg, rgba(255,255,255,0) 35%, rgba(255,250,235,.9) 50%, rgba(255,255,255,0) 65%);background-size:300% 100%}
#macro,#show{background-repeat:no-repeat}
.vignette{background:radial-gradient(ellipse 75% 60% at 50% 45%, rgba(0,0,0,0) 55%, rgba(20,5,8,.55) 100%)}
#phone{position:absolute;left:${(W - 700) / 2}px;top:300px;width:700px;height:1450px;border-radius:96px;background:#141012;box-shadow:0 60px 90px rgba(0,0,0,.5), inset 0 0 0 3px #3a2b2e;padding:18px;box-sizing:border-box}
#phone img{width:100%;height:100%;border-radius:80px;object-fit:cover;object-position:top;display:block;background:#F7F2EA}
#notch{position:absolute;left:50%;top:34px;width:170px;height:44px;margin-left:-85px;border-radius:30px;background:#141012}
#endSeal{position:absolute;left:${W / 2 - 150}px;top:520px}
</style></head><body>
<div id="bg" class="layer"></div><div id="light" class="layer"></div>
<svg id="grain" class="layer" width="${W}" height="${H}"><filter id="gr"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#gr)"/></svg>

<div id="s1" class="layer">
  <div id="sealShadow"></div>
  <div id="sealWrap">${seal('bigSeal', 580)}<div id="sealSheen"><div></div></div></div>
  <div id="brand" class="cap caps" style="top:${H / 2 + 300}px">LETTRES DE MANAM</div>
</div>

<div id="s2" class="layer"><div id="stage3d"><div id="card"><img src="${cardPng}"><div id="cardSheen"></div></div></div>
  <div id="cap2" class="cap" style="bottom:250px">made to be held</div></div>

<div id="s3" class="layer"><div id="macro" class="layer" style="background-image:url(${pin('champagne')})"></div><div class="layer vignette"></div>
  <div id="cap3" class="cap" style="bottom:250px">every detail, finished by hand</div></div>

<div id="s4" class="layer"><div id="phone"><img id="screen"><div id="notch"></div></div>
  <div id="cap4a" class="cap" style="top:130px">her names</div>
  <div id="cap4b" class="cap" style="top:130px">her invitation, in seconds</div></div>

<div id="s5" class="layer">
  ${['ivoire', 'kensington', 'roseantique', 'sage'].map((s, i) => `<div class="layer show" id="show${i}" style="background:url(${pin(s)}) center 40%/cover"></div>`).join('')}
  <div class="layer vignette"></div>
  ${['MAISON IVOIRE', 'KENSINGTON', 'ROSE ANTIQUE', 'CHÂTEAU SAGE'].map((n, i) => `<div class="cap caps" id="name${i}" style="bottom:170px;font-size:34px;color:#FFF6E6">${n}</div>`).join('')}
</div>

<div id="s6" class="layer">
  <div id="endSeal">${seal('smallSeal', 300)}</div>
  <div class="cap" style="top:880px;font-family:'Monsieur La Doulaise',cursive;font-style:normal;font-size:140px;line-height:1.3;color:#DCC088">Lettres de Manam</div>
  <div class="cap caps" style="top:1120px">PARIS · LONDON</div>
  <div class="cap" style="top:1230px;font-size:52px">link in bio</div>
</div>

<script>
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const ease = (x) => (x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const out3 = (x) => 1 - Math.pow(1 - x, 3);
const fade = (t, a, b, c, d) => Math.min(ease(prog(t, a, b)), 1 - ease(prog(t, c, d)));
const $ = (id) => document.getElementById(id);
window.setTime = (t) => {
  // 1 · the seal stamps down
  $('s1').style.opacity = 1 - ease(prog(t, 2.9, 3.3));
  const drop = prog(t, 0.35, 0.85), settle = prog(t, 0.85, 1.15);
  const s = t < 0.85 ? 1.5 - 0.52 * drop * drop : 0.98 + 0.02 * out3(settle);
  $('sealWrap').style.transform = 'scale(' + s + ')';
  $('sealWrap').style.opacity = ease(prog(t, 0.3, 0.55));
  $('sealShadow').style.opacity = 0.2 + 0.8 * ease(drop);
  $('sealShadow').style.transform = 'scale(' + (1.4 - 0.4 * drop) + ')';
  $('sealSheen').firstElementChild.style.transform = 'translateX(' + (-60 + 120 * ease(prog(t, 1.3, 2.4))) + '%)';
  $('brand').style.opacity = fade(t, 1.6, 2.3, 9, 9);
  $('light').style.transform = 'translate(' + (Math.sin(t * .35) * 60) + 'px,' + (Math.cos(t * .27) * 80) + 'px)';
  // 2 · the invitation, as if held in her hand
  $('s2').style.opacity = fade(t, 3.0, 3.6, 7.9, 8.3);
  const k = ease(prog(t, 3.0, 8.3));
  $('card').style.transform = 'translateY(' + (Math.sin(t * 1.5) * 14) + 'px) rotateY(' + (-26 + 40 * k) + 'deg) rotateX(' + (11 - 15 * k) + 'deg) rotateZ(' + (-2 + 3 * k) + 'deg) scale(' + (0.94 + 0.06 * k) + ')';
  const sw = t < 6 ? prog(t, 4.0, 5.4) : prog(t, 6.3, 7.6);
  $('cardSheen').style.backgroundPosition = (100 - 100 * ease(sw)) + '% 0';
  $('cardSheen').style.opacity = sw > 0 && sw < 1 ? 1 : 0;
  $('cap2').style.opacity = fade(t, 4.5, 5.3, 7.2, 7.8);
  // 3 · close-up of the details
  $('s3').style.opacity = fade(t, 8.0, 8.4, 11.3, 11.7);
  const m = ease(prog(t, 8.0, 11.7));
  $('macro').style.backgroundSize = (250 - 25 * m) + '%';
  $('macro').style.backgroundPosition = (10 + 45 * m) + '% ' + (80 - 35 * m) + '%';
  $('cap3').style.opacity = fade(t, 8.9, 9.6, 10.6, 11.2);
  // 4 · her names appearing on the website
  $('s4').style.opacity = fade(t, 11.4, 11.9, 17.2, 17.6);
  $('phone').style.transform = 'translateY(' + (160 * (1 - out3(prog(t, 11.4, 12.1)))) + 'px)';
  $('cap4a').style.opacity = fade(t, 12.2, 12.7, 14.1, 14.5);
  $('cap4b').style.opacity = fade(t, 14.7, 15.2, 16.8, 17.2);
  // 5 · the collection
  $('s5').style.opacity = fade(t, 17.4, 17.7, 20.9, 21.3);
  for (let i = 0; i < 4; i++) {
    const a = 17.4 + i * 0.95;
    const o = i === 3 ? ease(prog(t, a, a + 0.3)) : fade(t, a, a + 0.3, a + 0.95, a + 1.25);
    $('show' + i).style.opacity = i === 0 ? Math.min(1, 1 - ease(prog(t, a + 0.95, a + 1.25))) : o;
    $('show' + i).style.transform = 'scale(' + (1.04 + 0.08 * prog(t, a, a + 1.3)) + ')';
    $('name' + i).style.opacity = fade(t, a + 0.15, a + 0.4, a + 0.8, a + 1.0);
  }
  // 6 · signature
  $('s6').style.opacity = ease(prog(t, 21.1, 21.8));
  const e = prog(t, 21.2, 21.6);
  $('endSeal').style.transform = 'scale(' + (t < 21.6 ? 1.4 - 0.4 * e * e : 1) + ')';
};
</script></body></html>`;
}

// ---------- render ----------
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
try {
  // The cream invitation as a picture with soft paper edges.
  const tab = await browser.newPage();
  await tab.setViewport({ width: 500, height: 700, deviceScaleFactor: 2 });
  await tab.setContent(`<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}"><style>html,body{margin:0;background:transparent}</style></head><body>${renderDesign('Champ-Invitation', {})}</body></html>`, { waitUntil: 'networkidle0' });
  await tab.evaluate(() => document.fonts.ready);
  const cardPng = 'data:image/png;base64,' + (await tab.screenshot({ omitBackground: true, encoding: 'base64' }));

  // The real website on a phone.
  const site = await browser.newPage();
  await site.setViewport({ width: 390, height: 810, deviceScaleFactor: 2 });
  // 'load', not network-idle: the local site keeps a live-reload connection open.
  await site.goto(`${BASE}/order.html?suite=champagne&colour=bordeaux`, { waitUntil: 'load', timeout: 60000 });
  await site.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 800));
  await site.evaluate(() => { const el = document.getElementById('previewStage'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 12); });

  const stage = await browser.newPage();
  await stage.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  await stage.setContent(stageHtml(cardPng), { waitUntil: 'networkidle0', timeout: 60000 });
  await stage.evaluate(() => document.fonts.ready);

  let lastKey = null, screen = null;
  const total = DURATION * FPS;
  for (let f = 0; f < total; f++) {
    const t = f / FPS;
    if (t >= 11.3 && t <= 17.7) {
      const vals = valuesAt(t);
      const key = JSON.stringify(vals);
      if (key !== lastKey) {
        await site.evaluate((v) => {
          for (const [id, val] of Object.entries(v)) { const el = document.getElementById(id); if (el) el.value = val; }
          document.getElementById('name1').dispatchEvent(new Event('input', { bubbles: true }));
        }, vals);
        await new Promise((r) => setTimeout(r, 220));
        screen = 'data:image/jpeg;base64,' + (await site.screenshot({ type: 'jpeg', quality: 92, encoding: 'base64' }));
        await stage.evaluate((src) => { document.getElementById('screen').src = src; }, screen);
        await stage.evaluate(() => new Promise((r) => { const i = document.getElementById('screen'); i.complete ? r() : (i.onload = r); }));
        lastKey = key;
      }
    }
    await stage.evaluate((tt) => window.setTime(tt), t);
    await stage.screenshot({ path: join(tmp, `${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 92 });
    if (f % 60 === 0) process.stdout.write(`  ${Math.round((f / total) * 100)}%\r`);
  }
} finally {
  await browser.close();
}

// ---------- sound design (no music) ----------
const sounds = [];
const add = (src, filters, at) => sounds.push({ src, filters, at });
add(`anoisesrc=color=brown:amplitude=0.05:d=${DURATION}:sample_rate=48000`, 'lowpass=f=320,volume=0.6', 0); // quiet room
const thud = (at, vol) => add("aevalsrc=exprs='0.9*sin(2*PI*56*t)*exp(-8*t)+0.45*sin(2*PI*112*t)*exp(-15*t)+0.3*(random(0)*2-1)*exp(-50*t)':s=48000:d=0.8", `lowpass=f=1100,volume=${vol}`, at);
const paper = (at, d, vol) => add(`anoisesrc=color=white:amplitude=0.6:d=${d}:sample_rate=48000`, `bandpass=f=3200:width_type=h:w=3600,tremolo=f=13:d=0.9,afade=t=in:d=0.1,afade=t=out:st=${(d - 0.45).toFixed(2)}:d=0.45,volume=${vol}`, at);
const air = (at, d, vol) => add(`anoisesrc=color=pink:amplitude=0.7:d=${d}:sample_rate=48000`, `highpass=f=250,lowpass=f=2200,afade=t=in:d=${(d * 0.6).toFixed(2)},afade=t=out:st=${(d * 0.6).toFixed(2)}:d=${(d * 0.4).toFixed(2)},volume=${vol}`, at);
const shine = (at, d, vol) => add(`anoisesrc=color=white:amplitude=0.5:d=${d}:sample_rate=48000`, `highpass=f=7000,afade=t=in:d=${d / 2},afade=t=out:st=${d / 2}:d=${d / 2},volume=${vol}`, at);
const key = (at, vol) => add("aevalsrc=exprs='(random(0)*2-1)*exp(-t*260)':s=48000:d=0.06", `highpass=f=1800,lowpass=f=7500,volume=${vol}`, at);

air(0.1, 0.8, 0.35); thud(0.86, 1.0); shine(1.3, 1.1, 0.12);
paper(3.0, 1.3, 0.32); shine(4.0, 1.4, 0.08); shine(6.3, 1.3, 0.08);
paper(8.05, 1.1, 0.25);
air(11.3, 0.8, 0.4); keyTimes.forEach((k) => key(k, 0.32));
air(17.3, 0.7, 0.35); [18.35, 19.3, 20.25].forEach((a) => air(a - 0.15, 0.5, 0.18));
paper(21.05, 0.8, 0.2); thud(21.58, 0.55);

const audio = join(tmp, 'sound.wav');
const args = ['-y', '-loglevel', 'error'];
sounds.forEach((s) => args.push('-f', 'lavfi', '-i', s.src));
const chains = sounds.map((s, i) => `[${i}:a]${s.filters},adelay=delays=${Math.round(s.at * 1000)}:all=1[a${i}]`);
args.push('-filter_complex', `${chains.join(';')};${sounds.map((_, i) => `[a${i}]`).join('')}amix=inputs=${sounds.length}:normalize=0:duration=longest,atrim=0:${DURATION},alimiter=limit=0.9,aformat=channel_layouts=stereo[out]`, '-map', '[out]', '-ar', '48000', audio);
execFileSync('ffmpeg', args);

const video = join(out, 'lettres-de-manam-film.mp4');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(tmp, '%04d.jpg'), '-i', audio,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', video]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(tmp, '0150.jpg'), join(out, 'cover.jpg')]);
rmSync(tmp, { recursive: true, force: true });
console.log('\nFilm ready:', video);
