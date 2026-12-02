// Makes the TikTok film for the botanical "Fée" collection (1080 x 1920, about 15 seconds, sound effects, no music).
// The first 3 seconds are the hook: a wax seal slams onto vellum, cracks open, and gold fairy dust reveals the invitation.
//
//   npm run tiktok:fae
//
// With a real reaction clip (someone opening the box, joyful), it goes first and the film follows:
//
//   REACTION=/path/to/clip.mov npm run tiktok:fae
//   REACTION=/path/to/clip.mov REACTION_START=2.5 npm run tiktok:fae   (start 2.5 s into the clip)
//
// Output: social-kit/tiktok/fae-film.mp4 (videos are never committed).
import { readFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer';
import { renderDesign } from '../build.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'social-kit', 'tiktok');
const tmp = join(out, 'frames');
const FPS = 30, DURATION = 15.5, W = 1080, H = 1920;
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });

const FONTS = 'https://fonts.googleapis.com/css2?family=Monsieur+La+Doulaise&family=Pinyon+Script&family=Italiana&family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&display=swap';

// ---------- the designs, as sharp images ----------
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
const shoot = async (name) => {
  const p = await browser.newPage();
  await p.setViewport({ width: 600, height: 900, deviceScaleFactor: 2 });
  await p.setContent(`<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}"><style>body{margin:0}</style></head><body>${renderDesign(name, {})}</body></html>`, { waitUntil: 'networkidle0', timeout: 60000 });
  await p.evaluate(() => document.fonts.ready);
  const b64 = await p.screenshot({ type: 'jpeg', quality: 94, encoding: 'base64', clip: { x: 0, y: 0, width: 600, height: 900 } });
  await p.close();
  return 'data:image/jpeg;base64,' + b64;
};
const IMG = {};
for (const n of ['Fae-ClairDeLune', 'Fae-JardinDesFees', 'Fae-ForetEnchantee', 'Fae-LysLavande', 'Welcome-Chair']) IMG[n] = await shoot(n);

// ---------- the stage ----------
const seal = `<svg viewBox="-130 -130 260 260" width="560" height="560">
<defs><radialGradient id="sg" cx="38%" cy="32%" r="80%"><stop offset="0" stop-color="#7E8C68"/><stop offset="0.55" stop-color="#4E5B3F"/><stop offset="1" stop-color="#2E3826"/></radialGradient>
<filter id="sr"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="16"/></filter></defs>
<circle r="112" fill="url(#sg)" filter="url(#sr)"/>
<circle r="84" fill="none" stroke="#2A3322" stroke-opacity="0.55" stroke-width="5"/><circle r="84" fill="none" stroke="#B5C09C" stroke-opacity="0.35" stroke-width="1.5" transform="translate(-1.5 -1.5)"/>
<g stroke="#2A3322" stroke-opacity="0.6" stroke-width="3" fill="none" stroke-linecap="round"><path d="M0 58 C-4 20 -2 -20 6 -58"/>
${Array.from({ length: 9 }, (_, i) => { const y = 46 - i * 12; const l = 30 - i * 2.6; return `<path d="M${(i * 0.6).toFixed(1)} ${y} q${-l * 0.6} -6 ${-l} -16"/><path d="M${(i * 0.6).toFixed(1)} ${y} q${l * 0.6} -6 ${l} -16"/>`; }).join('')}</g>
<g stroke="#C9D3B0" stroke-opacity="0.35" stroke-width="1.2" fill="none" transform="translate(-1.5 -1.5)"><path d="M0 58 C-4 20 -2 -20 6 -58"/></g>
<ellipse cx="-44" cy="-52" rx="30" ry="14" fill="#FFFFFF" opacity="0.16" transform="rotate(-30 -44 -52)"/></svg>`;
const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}"><style>
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#E8E1D3}
#cam{position:absolute;inset:0;transform-origin:50% 46%}
.shot{position:absolute;left:0;top:${(H - 1620) / 2}px;width:${W}px;height:1620px;opacity:0}
.fill{position:absolute;inset:0;opacity:0}
.vel{position:absolute;top:0;width:${W / 2 + 2}px;height:${H}px;background:rgba(248,244,234,0.8);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.vel::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(97deg,rgba(255,255,255,0.05) 0 3px,rgba(0,0,0,0.015) 3px 7px)}
.rib{position:absolute;top:${H / 2 - 42}px;height:84px;background:linear-gradient(180deg,#9AA884,#7D8C67 45%,#A9B693 55%,#7A8964);box-shadow:0 6px 14px rgba(40,50,30,.25)}
.half{position:absolute;left:${W / 2 - 280}px;top:${H / 2 - 280}px;width:560px;height:560px;filter:drop-shadow(0 18px 22px rgba(30,30,20,.4))}
#end{position:absolute;inset:0;background:#F4EEE1;opacity:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
#end .name{font-family:'Pinyon Script',cursive;font-size:150px;color:#3F4B36;line-height:1}
#end .handle{margin-top:34px;font-family:'Italiana',serif;font-size:34px;letter-spacing:.42em;color:#8A7A54}
#end .frame{position:absolute;inset:60px;border:1.5px solid #C9B48A}
canvas{position:absolute;inset:0}
</style></head><body>
<div id="cam">
<div class="fill" id="bgA" style="background:#E8E1D3"></div>
<img class="shot" id="A" src="${IMG['Fae-ClairDeLune']}">
<div class="fill" style="background:#DCE0D2" id="bgB"></div><img class="shot" id="B" src="${IMG['Fae-JardinDesFees']}">
<div class="fill" style="background:#E6E2D4" id="bgC"></div><img class="shot" id="C" src="${IMG['Fae-ForetEnchantee']}">
<div class="fill" style="background:#E4E0E6" id="bgD"></div><img class="shot" id="D" src="${IMG['Fae-LysLavande']}">
<div class="fill" style="background:#8E9D7B" id="bgE"></div><img class="shot" id="E" src="${IMG['Welcome-Chair']}">
</div>
<div class="vel" id="vL" style="left:0"><div class="rib" style="left:0;right:0"></div></div>
<div class="vel" id="vR" style="right:0"><div class="rib" style="left:0;right:0"></div></div>
<div class="half" id="sL" style="clip-path:polygon(0 0,52% 0,47% 21%,55% 40%,46% 61%,53% 80%,49% 100%,0 100%)">${seal}</div>
<div class="half" id="sR" style="clip-path:polygon(52% 0,100% 0,100% 100%,49% 100%,53% 80%,46% 61%,55% 40%,47% 21%)">${seal}</div>
<div id="end"><div class="frame"></div><div class="name">Lettres de Manam</div><div class="handle">@LETTRESDEMANAM</div></div>
<canvas id="fx" width="${W}" height="${H}"></canvas>
<script>
const $ = (id) => document.getElementById(id);
const cl = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => (1 - Math.cos(Math.PI * cl(x))) / 2;
const out = (x) => 1 - Math.pow(1 - cl(x), 3);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const burst = Array.from({ length: 170 }, () => { const a = rnd() * Math.PI * 2, s = 300 + rnd() * 1300; return { vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, r: 1.5 + rnd() * 4.5, life: 1.0 + rnd() * 1.3, tw: rnd() * 6 }; });
const flies = Array.from({ length: 46 }, () => ({ x: rnd() * ${W}, y: rnd() * ${H}, ax: 20 + rnd() * 60, ay: 20 + rnd() * 70, fx: 0.2 + rnd() * 0.5, fy: 0.15 + rnd() * 0.4, p: rnd() * 6, r: 2 + rnd() * 3.5 }));
const cuts = [6.5, 7.8, 9.1, 10.5];
const dust = cuts.map(() => Array.from({ length: 60 }, () => ({ x: rnd() * ${W}, y: rnd() * ${H}, r: 1.5 + rnd() * 3.5, d: rnd() * 0.25 })));
const ctx = $('fx').getContext('2d');
function dot(x, y, r, a, core) {
  if (a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 6);
  g.addColorStop(0, 'rgba(255,236,180,' + (0.9 * a) + ')'); g.addColorStop(0.3, 'rgba(246,214,140,' + (0.35 * a) + ')'); g.addColorStop(1, 'rgba(246,214,140,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 6, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,250,232,' + a + ')'; ctx.beginPath(); ctx.arc(x, y, r * (core || 0.7), 0, 7); ctx.fill();
}
function star(x, y, s, a) {
  if (a <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = 'rgba(255,246,214,' + a + ')';
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(1, -1, 10, 0); ctx.quadraticCurveTo(1, 1, 0, 10); ctx.quadraticCurveTo(-1, 1, -10, 0); ctx.quadraticCurveTo(-1, -1, 0, -10); ctx.fill(); ctx.restore();
}
window.setTime = (t) => {
  // which picture is on screen
  const scenes = [['A', 0, 6.5], ['B', 6.5, 7.8], ['C', 7.8, 9.1], ['D', 9.1, 10.5], ['E', 10.5, 13.4]];
  for (const [id, a, b] of scenes) {
    const on = t >= a && t < b ? 1 : 0;
    $(id).style.opacity = on; $('bg' + id).style.opacity = on;
  }
  // camera
  let s = 1, ox = 0, oy = 0, blur = 0, origin = '50% 46%';
  if (t < 6.5) {
    s = t < 1.6 ? 1.28 - 0.26 * out((t - 0.8) / 0.8) : 1.02 + 0.3 * ease((t - 2.4) / 4.1);
    blur = t < 0.8 ? 7 : 7 * (1 - out((t - 0.8) / 0.7));
    origin = '50% 44%';
  } else if (t < 10.5) {
    const a = cuts.filter((c) => c <= t).pop(); const k = (t - a) / 1.3;
    s = 1.12 - 0.1 * out(k); oy = -20 * k;
  } else if (t < 13.4) {
    s = 1.0 + 0.55 * ease((t - 10.7) / 2.6); origin = '50% 25%';
  }
  if (t < 0.3) { const k = (0.3 - t) / 0.3; ox += Math.sin(t * 90) * 14 * k; oy += Math.cos(t * 75) * 10 * k; }
  $('cam').style.transformOrigin = origin;
  $('cam').style.transform = 'translate(' + ox + 'px,' + oy + 'px) scale(' + s + ')';
  $('cam').style.filter = blur > 0.05 ? 'blur(' + blur.toFixed(2) + 'px)' : 'none';
  // vellum wrap slides apart
  const v = out((t - 0.8) / 0.75);
  $('vL').style.transform = 'translateX(' + (-v * 620) + 'px) rotate(' + (-v * 4) + 'deg)';
  $('vR').style.transform = 'translateX(' + (v * 620) + 'px) rotate(' + (v * 4) + 'deg)';
  $('vL').style.display = $('vR').style.display = v >= 1 ? 'none' : 'block';
  // seal: slams in, cracks, the halves fly apart
  const land = t < 0.1 ? 1.45 - 0.45 * out(t / 0.1) : 1;
  const c = out((t - 0.55) / 0.7);
  const fade = 1 - cl((t - 1.05) / 0.3);
  $('sL').style.transform = 'translate(' + (-c * 430) + 'px,' + (c * 260) + 'px) rotate(' + (-c * 38) + 'deg) scale(' + land + ')';
  $('sR').style.transform = 'translate(' + (c * 430) + 'px,' + (c * 300) + 'px) rotate(' + (c * 34) + 'deg) scale(' + land + ')';
  $('sL').style.opacity = $('sR').style.opacity = fade;
  // end card
  $('end').style.opacity = ease((t - 13.4) / 0.45);
  // light
  ctx.clearRect(0, 0, ${W}, ${H});
  if (t >= 0.8 && t < 3.2) {
    const dt = t - 0.8;
    for (const p of burst) {
      const k = (1 - Math.exp(-3 * dt)) / 3;
      const a = 1 - dt / p.life;
      const x = ${W / 2} + p.vx * k, y = ${H / 2} + p.vy * k + 40 * dt * dt;
      if (p.r > 4.6) star(x, y, p.r / 4, a * (0.6 + 0.4 * Math.sin(t * 20 + p.tw))); else dot(x, y, p.r, a);
    }
    if (dt < 0.35) { const g = ctx.createRadialGradient(${W / 2}, ${H / 2}, 0, ${W / 2}, ${H / 2}, 900); g.addColorStop(0, 'rgba(255,240,200,' + (0.75 * (1 - dt / 0.35)) + ')'); g.addColorStop(1, 'rgba(255,240,200,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, ${W}, ${H}); }
  }
  if (t > 1.0) {
    const a0 = cl((t - 1.0) / 0.8);
    for (const f of flies) {
      const x = f.x + Math.sin(t * f.fx + f.p) * f.ax, y = f.y + Math.cos(t * f.fy + f.p) * f.ay - t * 6;
      dot(x, ((y % ${H}) + ${H}) % ${H}, f.r, a0 * (0.35 + 0.35 * Math.sin(t * 2.4 + f.p)));
    }
  }
  cuts.forEach((c0, i) => {
    const d = t - c0 + 0.12;
    if (d > 0 && d < 0.7) for (const p of dust[i]) { const k = (d - p.d) / 0.45; if (k > 0 && k < 1) star(p.x, p.y - k * 40, p.r / 3, Math.sin(Math.PI * k)); }
  });
};
</script></body></html>`;

const stage = await browser.newPage();
await stage.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
await stage.setContent(html, { waitUntil: 'networkidle0', timeout: 90000 });
await stage.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });
const frames = Math.round(DURATION * FPS);
for (let f = 0; f < frames; f++) {
  await stage.evaluate((tt) => window.setTime(tt), f / FPS);
  await stage.screenshot({ path: join(tmp, `${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 92 });
  if (f % 60 === 0) process.stdout.write(`frame ${f}/${frames}\r`);
}
await browser.close();

// ---------- sound design (no music) ----------
const sounds = [];
const add = (src, filters, at) => sounds.push({ src, filters, at });
add(`anoisesrc=color=brown:amplitude=0.05:d=${DURATION}:sample_rate=48000`, 'lowpass=f=320,volume=0.6', 0);
const thud = (at, vol) => add("aevalsrc=exprs='0.9*sin(2*PI*52*t)*exp(-7*t)+0.5*sin(2*PI*104*t)*exp(-14*t)+0.35*(random(0)*2-1)*exp(-45*t)':s=48000:d=0.9", `lowpass=f=1100,volume=${vol}`, at);
const crack = (at, vol) => add("aevalsrc=exprs='(random(0)*2-1)*(exp(-t*55)+0.6*exp(-abs(t-0.05)*120)+0.4*exp(-abs(t-0.11)*160))':s=48000:d=0.3", `highpass=f=1200,lowpass=f=9000,volume=${vol}`, at);
const chime = (at, vol, d = 2.4) => add(`aevalsrc=exprs='(0.5*sin(2*PI*2093*t)+0.35*sin(2*PI*2637*t)*exp(-0.5*t)+0.3*sin(2*PI*3136*t)*exp(-t)+0.2*sin(2*PI*4186*t)*exp(-1.5*t))*exp(-2*t)*(1+0.3*sin(2*PI*7*t))':s=48000:d=${d}`, `afade=t=in:d=0.01,volume=${vol}`, at);
const shine = (at, d, vol) => add(`anoisesrc=color=white:amplitude=0.5:d=${d}:sample_rate=48000`, `highpass=f=7000,afade=t=in:d=${d / 3},afade=t=out:st=${d / 3}:d=${(2 * d) / 3},volume=${vol}`, at);
const paper = (at, d, vol) => add(`anoisesrc=color=white:amplitude=0.6:d=${d}:sample_rate=48000`, `bandpass=f=3000:width_type=h:w=3400,tremolo=f=11:d=0.85,afade=t=in:d=0.08,afade=t=out:st=${(d - 0.4).toFixed(2)}:d=0.4,volume=${vol}`, at);
const whoosh = (at, d, vol) => add(`anoisesrc=color=pink:amplitude=0.7:d=${d}:sample_rate=48000`, `highpass=f=300,lowpass=f=2600,afade=t=in:d=${(d * 0.7).toFixed(2)},afade=t=out:st=${(d * 0.7).toFixed(2)}:d=${(d * 0.3).toFixed(2)},volume=${vol}`, at);

thud(0.04, 1.0);
crack(0.55, 0.55);
chime(0.8, 0.32); shine(0.78, 1.6, 0.16); paper(0.82, 0.9, 0.3);
chime(2.2, 0.08, 1.6);
[6.5, 7.8, 9.1, 10.5].forEach((c) => { whoosh(c - 0.35, 0.45, 0.4); chime(c, 0.07, 1.2); });
chime(13.45, 0.16); thud(13.42, 0.45);

const audio = join(tmp, 'sound.wav');
const args = ['-y', '-loglevel', 'error'];
sounds.forEach((s) => args.push('-f', 'lavfi', '-i', s.src));
const chains = sounds.map((s, i) => `[${i}:a]${s.filters},adelay=delays=${Math.round(s.at * 1000)}:all=1[a${i}]`);
args.push('-filter_complex', `${chains.join(';')};${sounds.map((_, i) => `[a${i}]`).join('')}amix=inputs=${sounds.length}:normalize=0:duration=longest,atrim=0:${DURATION},alimiter=limit=0.9,aformat=channel_layouts=stereo[out]`, '-map', '[out]', '-ar', '48000', audio);
execFileSync('ffmpeg', args);

const film = join(tmp, 'film.mp4');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(tmp, '%04d.jpg'), '-i', audio,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', film]);
const video = join(out, 'fae-film.mp4');

// ---------- optional: a real reaction clip goes first ----------
const reaction = process.env.REACTION;
if (reaction && existsSync(reaction)) {
  const start = String(parseFloat(process.env.REACTION_START || '0'));
  const hasAudio = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', reaction]).toString().trim() !== '';
  const inputs = ['-ss', start, '-t', '3', '-i', reaction, '-i', film];
  if (!hasAudio) inputs.push('-f', 'lavfi', '-t', '3', '-i', 'anullsrc=r=48000:cl=stereo');
  const ra = hasAudio ? '[0:a]aformat=sample_rates=48000:channel_layouts=stereo,afade=t=out:st=2.7:d=0.3[ra]' : '[2:a]anull[ra]';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex',
    `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},setsar=1,format=yuv420p[rv];${ra};[1:v]setsar=1[fv];[1:a]aformat=sample_rates=48000:channel_layouts=stereo[fa];[rv][ra][fv][fa]concat=n=2:v=1:a=1[v][a]`,
    '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', video]);
} else {
  if (reaction) console.warn('Reaction clip not found, making the film without it:', reaction);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', film, '-c', 'copy', '-movflags', '+faststart', video]);
}
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(tmp, '0075.jpg'), join(out, 'fae-cover.jpg')]);
rmSync(tmp, { recursive: true, force: true });
console.log('\nFilm ready:', video);
