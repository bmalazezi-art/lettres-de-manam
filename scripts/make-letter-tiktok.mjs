// TikTok film: the real website on a phone. The shop opens, then a Digital Letter: the guest taps the wax seal,
// the envelope opens, and we scroll through everything it holds, ending with an RSVP.
// 1080 x 1920, about 30 seconds, with sound effects.
//
//   0.0 –  3.4  the home page, scrolling down to the Digital Letters card (hook caption)
//   3.4 –  6.4  the Digital Letters page and its four designs
//   6.4 – 13.6  a sealed letter "for you": tap, the seal breaks, the envelope opens
//  13.6 – 27.0  scrolling: countdown, programme, venue & map, story, details, RSVP → Merci
//  27.0 – 30.0  end card
//
// Needs the website running (npm run dev). BASE=http://localhost:4322 if it runs on another port.
//   npm run tiktok:letter
// Output: social-kit/tiktok/letter-film.mp4 (videos are never committed) and letter-cover.jpg.
// FRAMES=0,200,400 renders only those frames (for checking).
import { mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'social-kit', 'tiktok');
const tmp = join(out, 'frames', 'letter');
const BASE = process.env.BASE || 'http://localhost:4321';
const FPS = 30;
const ONLY = process.env.FRAMES ? new Set(process.env.FRAMES.split(',').map(Number)) : null;
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });

// A clock we move ourselves: timers, Date.now and every CSS animation follow it, so each frame is exact.
const CLOCK = `(() => {
  let vt = 0, id = 1; const timers = [];
  window.setTimeout = (fn, ms = 0, ...a) => { const i = id++; timers.push({ i, t: vt + (+ms || 0), fn, a }); return i; };
  window.setInterval = (fn, ms) => { const i = id++; const rep = () => timers.push({ i, t: vt + Math.max(+ms || 0, 1), fn: () => { fn(); rep(); }, a: [] }); rep(); return i; };
  window.clearTimeout = window.clearInterval = (i) => { for (let k = timers.length - 1; k >= 0; k--) if (timers[k].i === i) timers.splice(k, 1); };
  const D0 = Date.now(), now = Date.now; Date.now = () => D0 + vt;
  const seen = new WeakMap();
  window.__advance = (ms) => {
    const end = vt + ms;
    for (;;) { timers.sort((x, y) => x.t - y.t); const n = timers[0]; if (!n || n.t > end) break; timers.shift(); vt = n.t; try { n.fn(...n.a); } catch (e) {} }
    vt = end;
    for (const an of document.getAnimations()) { if (an.timeline && !(an.timeline instanceof DocumentTimeline)) continue; if (!seen.has(an)) seen.set(an, vt - ms); an.pause(); an.currentTime = vt - seen.get(an); }
  };
})();`;

// Captions, the finger tap and the end card are drawn on top of the real page.
const OVERLAY = `
#tt-cap{position:fixed;left:0;right:0;top:9.5%;z-index:999;display:flex;justify-content:center;pointer-events:none;transition:none}
#tt-cap span{max-width:84%;background:#fff;color:#111;font:700 19px/1.3 -apple-system,'Helvetica Neue',Arial,sans-serif;padding:7px 12px;border-radius:9px;text-align:center;box-shadow:0 2px 10px rgba(0,0,0,.25)}
#tt-tap{position:fixed;z-index:998;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.55);border:2px solid rgba(255,255,255,.9);box-shadow:0 0 0 1px rgba(0,0,0,.15);pointer-events:none;opacity:0}
#tt-end{position:fixed;inset:0;z-index:1000;background:#F6F0E6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;opacity:0;pointer-events:none;color:#5A1E29}
#tt-end .a{font-family:'Libre Caslon Text',serif;font-size:11px;letter-spacing:.34em}
#tt-end .b{font-family:'Pinyon Script',cursive;font-size:58px;line-height:1.05}
#tt-end .c{font-family:'Cormorant Garamond',serif;font-style:italic;font-size:21px;color:#6E5A4E;max-width:290px;line-height:1.4}
#tt-end .d{margin-top:14px;font:700 17px/1.3 -apple-system,'Helvetica Neue',Arial,sans-serif;background:#5A1E29;color:#F6F0E6;padding:9px 16px;border-radius:9px}
#tt-end img{width:150px;box-shadow:0 12px 26px rgba(60,20,25,.3);margin-bottom:10px}`;

const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--force-gpu-mem-available-mb=4096'] });
const page = await browser.newPage();
await page.setViewport({ width: 375, height: 667, deviceScaleFactor: 2.88, isMobile: true, hasTouch: true });
await page.evaluateOnNewDocument(CLOCK);

let frame = 0;
const sfx = []; // [seconds, kind]
const at = () => frame / FPS;
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

async function open(path) {
  await page.goto(BASE + path, { waitUntil: 'load', timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: OVERLAY });
  await page.evaluate(() => {
    document.querySelectorAll('iframe[loading]').forEach((f) => f.removeAttribute('loading'));
    for (const id of ['tt-cap', 'tt-tap', 'tt-end']) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); }
    window.__cap = (t) => { document.getElementById('tt-cap').innerHTML = t ? `<span>${t}</span>` : ''; };
  });
  await new Promise((r) => setTimeout(r, 900)); // let the phone previews in iframes draw
}

// One frame: move the page clock, run what the moment needs, take the picture.
async function shoot(fn) {
  await page.evaluate((ms) => window.__advance(ms), 1000 / FPS);
  if (fn) await page.evaluate(fn);
  // give IntersectionObserver a moment, then freeze the animations it just started
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.evaluate(() => window.__advance(0));
  if (!ONLY || ONLY.has(frame)) await page.screenshot({ path: join(tmp, `${String(frame).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 90 });
  frame++;
}
async function hold(sec, fn) { for (let i = 0, n = Math.round(sec * FPS); i < n; i++) await shoot(fn); }
// scroll smoothly from the current position to y over sec seconds
async function scrollTo(y, sec) {
  const from = await page.evaluate(() => scrollY), n = Math.round(sec * FPS);
  for (let i = 1; i <= n; i++) { const v = from + (y - from) * ease(i / n); await shoot(`scrollTo(0, ${v})`); }
}
const top = (sel, off = 0) => page.evaluate((s, o) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + scrollY - o : 0; }, sel, off);
const cap = (t) => page.evaluate((x) => window.__cap(x), t);
// a finger tap on an element: a soft circle grows and fades, then the click happens
async function tap(sel, kind = 'tap') {
  const p = await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
  sfx.push([at(), kind]);
  for (let i = 0; i < 9; i++) {
    const k = i / 8;
    await shoot(`(() => { const t = document.getElementById('tt-tap'); t.style.left='${p.x}px'; t.style.top='${p.y}px'; t.style.opacity=${(1 - k).toFixed(2)}; t.style.transform='scale(${(0.7 + k * 0.7).toFixed(2)})'; })()`);
    if (i === 2) await page.evaluate((s) => document.querySelector(s).click(), sel);
  }
}

/* ───────── 1. the shop ───────── */
await open('/index.html');
await cap('this wedding invitation opens itself 😳');
sfx.push([0, 'whoosh']);
await hold(0.5);
await scrollTo(await top('a[href="digital-letters.html"]', 70), 1.6);
await hold(0.3);
await page.evaluate(() => { document.querySelector('a[href="digital-letters.html"]').addEventListener('click', (e) => e.preventDefault()); });
await tap('a[href="digital-letters.html"] img');
await hold(0.1);

/* ───────── 2. the Digital Letters page ───────── */
await open('/digital-letters.html');
sfx.push([at(), 'whoosh']);
await cap('4 designs, sent as one link 💌');
await hold(0.3);
await scrollTo(await top('.phones', -20), 1.1);
await hold(0.3);
await scrollTo(await top('.phones figure:nth-child(3)', -20), 0.8);
await hold(0.2);

/* ───────── 3. the sealed letter ───────── */
await open('/lettre.html?d=bordeaux&to=you');
sfx.push([at(), 'whoosh']);
await cap('POV: it lands on your phone…');
await hold(1.1);
await cap('tap the seal 🤍');
await hold(0.5);
const t0 = at();
await tap('.seal', 'crack');
sfx.push([t0 + 1.25, 'swish'], [t0 + 2.2, 'swish'], [t0 + 3.6, 'chime']);
await cap('');
await hold(4.9);
await hold(0.7);

/* ───────── 4. everything inside ───────── */
const S = async (sel, text, sec = 0.9, holdSec = 1.1, off = 40) => {
  await scrollTo(await top(sel, off), sec);
  await cap(text);
  await hold(holdSec);
};
await S('#count', 'a live countdown ⏳', 0.9, 1.2, 230);
await S('.timeline', 'the whole day, hour by hour', 0.9, 1.1, 210);
await S('.venue-art', 'the venue + map + add to calendar 📍', 0.9, 1.2, 230);
await S('.chapters', 'your love story 🥹', 0.9, 1.1, 200);
await scrollTo(await top('.faq', 220), 0.9);
await cap('every detail your guests ask about');
await hold(0.4);
await tap('.faq details summary');
await hold(0.8);
await scrollTo(await top('#rf', 140), 0.9);
await cap('and they RSVP right there 👇');
await hold(0.4);
// the guest writes their name and accepts
await page.evaluate(() => { const n = document.getElementById('rn'); n.value = ''; });
for (const ch of 'Sophie Laurent') { await shoot(`(() => { const n = document.getElementById('rn'); n.value += ${JSON.stringify(ch)}; })()`); }
await hold(0.2);
await tap('.choice label:first-child span');
await page.evaluate(() => { document.querySelector('input[value=yes]').checked = true; });
await hold(0.3);
await page.evaluate(() => { document.getElementById('rs').value = 'September'; });
await hold(0.2);
await scrollTo(await top('#rf button', 380), 0.6);
await tap('#rf button', 'tap');
sfx.push([at(), 'chime']);
await page.evaluate(() => document.getElementById('rsvp').scrollIntoView());
await page.evaluate(() => scrollBy(0, -150));
await cap('reply sent straight to the couple ✨');
await hold(1.6);

/* ───────── 5. end card ───────── */
await page.evaluate(() => {
  const e = document.getElementById('tt-end');
  e.innerHTML = `<img src="lettre-cover.jpg" alt=""><div class="a">LETTRES DE MANAM</div><div class="b">Digital Letters</div><div class="c">Four designs. Tap the seal on our website and try one.</div><div class="d">which one would you send? 1, 2, 3 or 4 👇</div>`;
  window.__cap('');
});
await new Promise((r) => setTimeout(r, 500));
sfx.push([at(), 'whoosh']);
for (let i = 0; i < 12; i++) await shoot(`document.getElementById('tt-end').style.opacity=${(i / 11).toFixed(2)}`);
await hold(2.3);
await browser.close();

const DURATION = frame / FPS;
console.log(`${frame} frames, ${DURATION.toFixed(1)} s`);
if (ONLY) process.exit(0);

/* ───────── sound ───────── */
const SOUND = {
  tap: 'sine=f=2300:d=0.05,afade=t=out:st=0:d=0.05,volume=0.35',
  crack: 'anoisesrc=d=0.16:c=white:a=0.7,highpass=f=1400,afade=t=out:st=0.02:d=0.14,volume=1.3',
  swish: 'anoisesrc=d=0.8:c=pink:a=0.5,bandpass=f=1700:w=1400,afade=t=in:d=0.3,afade=t=out:st=0.35:d=0.45,volume=0.9',
  chime: "aevalsrc='0.22*sin(2*PI*1318.5*t)*exp(-2.6*t)+0.15*sin(2*PI*1975.5*t)*exp(-3.4*t)+0.1*sin(2*PI*2637*t)*exp(-4*t)':d=2.2",
  whoosh: 'anoisesrc=d=0.5:c=brown:a=0.6,lowpass=f=1000,afade=t=in:d=0.2,afade=t=out:st=0.2:d=0.3,volume=0.8',
};
// a soft music-box pad underneath
const pad = `aevalsrc='0.035*sin(2*PI*261.6*t)+0.03*sin(2*PI*329.6*t)+0.03*sin(2*PI*392*t)+0.02*sin(2*PI*523.3*t)*(0.6+0.4*sin(2*PI*0.25*t))':d=${DURATION.toFixed(2)},afade=t=in:d=1.5,afade=t=out:st=${(DURATION - 1.5).toFixed(2)}:d=1.5`;
const args = ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', pad];
const parts = [];
sfx.forEach(([t, k], i) => { args.push('-f', 'lavfi', '-i', SOUND[k]); const ms = Math.max(0, Math.round(t * 1000)); parts.push(`[${i + 1}]adelay=${ms}|${ms}[s${i}]`); });
const audio = join(tmp, 'sound.m4a');
args.push('-filter_complex', `${parts.join(';')};[0]${sfx.map((_, i) => `[s${i}]`).join('')}amix=inputs=${sfx.length + 1}:normalize=0,alimiter=limit=0.9[a]`, '-map', '[a]', '-ac', '2', '-t', DURATION.toFixed(2), '-c:a', 'aac', '-b:a', '160k', audio);
execFileSync('ffmpeg', args);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(tmp, '%04d.jpg'), '-i', audio,
  '-vf', 'scale=1080:1920:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-c:a', 'copy', '-movflags', '+faststart', '-shortest', join(out, 'letter-film.mp4')]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(tmp, '0300.jpg'), '-vf', 'scale=1080:1920', join(out, 'letter-cover.jpg')]);
rmSync(tmp, { recursive: true, force: true });
console.log('Made social-kit/tiktok/letter-film.mp4 and letter-cover.jpg');
