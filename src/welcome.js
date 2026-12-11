// The wax seal welcome: on someone's first visit the home page arrives sealed, like one of our letters.
// A tap (or Enter, or "skip") breaks the seal, the flap lifts and the envelope slides away.
// Shown once per browser; never shown to people who prefer less motion, or with ?noseal in the address.
(function () {
  const KEY = 'mv-welcomed';
  try { if (localStorage.getItem(KEY) || /[?&]noseal/.test(location.search) || location.hash) return; } catch (e) { return; }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const css = `
#mv-welcome{position:fixed;inset:0;z-index:9999;perspective:1600px;cursor:pointer;-webkit-tap-highlight-color:transparent}
#mv-welcome .pan{position:absolute;left:0;right:0;background:#5A1E29;transition:transform 1.1s cubic-bezier(.7,0,.25,1)}
#mv-welcome .pan::after{content:"";position:absolute;inset:0;opacity:.28;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
#mv-welcome .bot{bottom:0;height:100%;background:linear-gradient(180deg,#4E1923,#5A1E29 60%,#4A1720)}
#mv-welcome .bot::before{content:"";position:absolute;inset:0;background:linear-gradient(to top right,transparent calc(50% - 1px),rgba(0,0,0,.18) 50%,transparent calc(50% + 2px)) left/50% 100% no-repeat,linear-gradient(to top left,transparent calc(50% - 1px),rgba(0,0,0,.18) 50%,transparent calc(50% + 2px)) right/50% 100% no-repeat}
#mv-welcome .flap{top:0;height:56%;background:linear-gradient(180deg,#6A2431,#5E202C);clip-path:polygon(0 0,100% 0,50% 100%);transform-origin:50% 0;z-index:2;filter:drop-shadow(0 6px 10px rgba(0,0,0,.35))}
#mv-welcome .rule{position:absolute;top:0;left:0;width:100%;height:56%;z-index:3;pointer-events:none;transition:opacity .4s}
#mv-welcome .seal{position:absolute;left:50%;top:56%;width:118px;height:118px;margin:-59px 0 0 -59px;z-index:4;border:0;padding:0;background:none;cursor:pointer}
#mv-welcome .seal .h{position:absolute;inset:0;transition:transform .8s cubic-bezier(.4,0,.7,1),opacity .8s}
#mv-welcome .seal svg{width:100%;height:100%;display:block;overflow:visible}
#mv-welcome .seal .ring{position:absolute;inset:-14px;border-radius:50%;border:1px solid rgba(232,212,170,.7);animation:mvring 2.6s ease-out infinite}
#mv-welcome .seal:focus-visible{outline:2px solid #E8D4AA;outline-offset:8px;border-radius:50%}
#mv-welcome .txt{position:absolute;left:0;right:0;top:calc(56% + 92px);z-index:3;text-align:center;color:#E8D4AA;transition:opacity .5s}
#mv-welcome .txt .a{font:400 11px/1 'Libre Caslon Text',Georgia,serif;letter-spacing:.42em;opacity:.85}
#mv-welcome .txt .b{font:400 clamp(40px,8vw,64px)/1.1 'Pinyon Script',cursive;margin:14px 0 10px}
#mv-welcome .txt .c{font:400 11px/1 'Libre Caslon Text',Georgia,serif;letter-spacing:.34em;opacity:.7;animation:mvpulse 2.4s ease-in-out infinite}
#mv-welcome .skip{position:absolute;right:18px;top:16px;z-index:5;background:none;border:0;color:#E8D4AA;font:400 11px/1 'Libre Caslon Text',Georgia,serif;letter-spacing:.3em;opacity:.65;cursor:pointer;padding:10px}
#mv-welcome .skip:hover{opacity:1}
#mv-welcome.open .seal .l{transform:translate(-50px,200px) rotate(-38deg);opacity:0}
#mv-welcome.open .seal .r{transform:translate(56px,210px) rotate(42deg);opacity:0}
#mv-welcome.open .seal .ring,#mv-welcome.open .txt,#mv-welcome.open .rule,#mv-welcome.open .skip{opacity:0;animation:none}
#mv-welcome.open .flap{transform:rotateX(178deg);transition-delay:.35s}
#mv-welcome.gone .flap{transform:rotateX(178deg) translateY(110vh)}
#mv-welcome.gone .bot{transform:translateY(105%)}
#mv-welcome.gone{pointer-events:none}
@keyframes mvring{0%{transform:scale(.85);opacity:.8}100%{transform:scale(1.35);opacity:0}}
@keyframes mvpulse{50%{opacity:.35}}
html.mv-sealed,html.mv-sealed body{overflow:hidden}
html.mv-sealed body{visibility:hidden}
#mv-welcome{visibility:visible}`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  // A bordeaux wax seal with an "M", drawn as two halves so it can break.
  const blob = (() => { let d = ''; for (let i = 0; i <= 36; i++) { const a = (i / 36) * Math.PI * 2, r = 52 + Math.sin(a * 7) * 3.2 + Math.sin(a * 11 + 1) * 2.2; d += (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1); } return d + 'Z'; })();
  const half = (side) => (side < 0 ? '-80,-80 2,-80 -3,-40 4,-14 -4,8 3,30 -2,80 -80,80' : '2,-80 80,-80 80,80 -2,80 3,30 -4,8 4,-14 -3,-40');
  const seal = [-1, 1].map((side) => `<span class="h ${side < 0 ? 'l' : 'r'}"><svg viewBox="-64 -64 128 128" aria-hidden="true"><defs>
    <radialGradient id="mvw${side}" cx="36%" cy="30%" r="78%"><stop offset="0" stop-color="#9A3A48"/><stop offset=".4" stop-color="#7A2533"/><stop offset="1" stop-color="#4A1520"/></radialGradient>
    <filter id="mvb${side}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.5"/></filter>
    <clipPath id="mvc${side}"><polygon points="${half(side)}"/></clipPath></defs>
    <g clip-path="url(#mvc${side})"><path d="${blob}" fill="#000" opacity=".4" transform="translate(2 6)" filter="url(#mvb${side})"/>
    <path d="${blob}" fill="url(#mvw${side})"/><circle r="38" fill="#6E2230"/><circle r="38" fill="none" stroke="#B8606C" stroke-opacity=".5" stroke-width="1.3" transform="translate(.9 1.1)"/>
    <circle r="38" fill="none" stroke="#3E111A" stroke-width="1.6"/><circle r="33" fill="none" stroke="#3E111A" stroke-opacity=".7" stroke-width="1.6" stroke-dasharray=".1 4.2" stroke-linecap="round"/>
    <text y="15" text-anchor="middle" font-family="Pinyon Script, cursive" font-size="46" fill="#B8606C" opacity=".7" transform="translate(.8 .9)">M</text>
    <text y="15" text-anchor="middle" font-family="Pinyon Script, cursive" font-size="46" fill="#3E111A">M</text>
    <ellipse cx="-24" cy="-30" rx="13" ry="5" fill="#fff" opacity=".2" transform="rotate(-38 -24 -30)"/></g></svg></span>`).join('');

  const el = document.createElement('div');
  el.id = 'mv-welcome';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Welcome to Lettres de Manam');
  el.innerHTML = `<div class="pan bot"></div><div class="pan flap"></div>
    <svg class="rule" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="3,0 50,92 97,0" fill="none" stroke="#E8D4AA" stroke-opacity=".55" stroke-width="1" vector-effect="non-scaling-stroke"/><polyline points="5,0 50,88 95,0" fill="none" stroke="#E8D4AA" stroke-opacity=".3" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>
    <button class="seal" type="button" aria-label="Break the seal and enter"><span class="ring"></span>${seal}</button>
    <div class="txt"><div class="a">A LETTER FOR YOU FROM</div><div class="b">Lettres de Manam</div><div class="c">TAP THE SEAL TO OPEN</div></div>
    <button class="skip" type="button">SKIP</button>`;
  document.documentElement.classList.add('mv-sealed');
  const mount = () => { document.body.appendChild(el); el.querySelector('.seal').focus({ preventScroll: true }); };
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);

  let done = false;
  function open(fast) {
    if (done) return;
    done = true;
    try { localStorage.setItem(KEY, '1'); } catch (e) { /* ignore */ }
    el.classList.add('open');
    setTimeout(() => { el.classList.add('gone'); document.documentElement.classList.remove('mv-sealed'); }, fast ? 150 : 1350);
    setTimeout(() => el.remove(), fast ? 1400 : 2600);
  }
  el.addEventListener('click', (e) => open(e.target.closest('.skip')));
  document.addEventListener('keydown', (e) => { if (!done && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(e.key === 'Escape'); } });
})();
