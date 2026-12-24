// The page in front of /admin: one of our envelopes, closed with the wax seal.
// It needs no scripts (the admin page allows none), so everything here is plain HTML and CSS.
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The same uneven wax edge as the seal on the home page (src/welcome.js).
const wax = (() => {
  let d = '';
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2, r = 52 + Math.sin(a * 7) * 3.2 + Math.sin(a * 11 + 1) * 2.2;
    d += (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1);
  }
  return d + 'Z';
})();
const letter = (fill, more = '') => `<text y="15" text-anchor="middle" font-family="'Pinyon Script', cursive" font-size="46" fill="${fill}"${more}>M</text>`;
const seal = `<svg class="seal" viewBox="-64 -64 128 128" aria-hidden="true"><defs>
<radialGradient id="wax" cx="36%" cy="30%" r="78%"><stop offset="0" stop-color="#9A3A48"/><stop offset=".4" stop-color="#7A2533"/><stop offset="1" stop-color="#4A1520"/></radialGradient>
<filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.5"/></filter></defs>
<path d="${wax}" opacity=".35" transform="translate(1 5)" filter="url(#soft)"/><path d="${wax}" fill="url(#wax)"/>
<circle r="38" fill="#6E2230"/><circle r="38" fill="none" stroke="#B8606C" stroke-opacity=".5" stroke-width="1.3" transform="translate(.9 1.1)"/>
<circle r="38" fill="none" stroke="#3E111A" stroke-width="1.6"/><circle r="33" fill="none" stroke="#3E111A" stroke-opacity=".7" stroke-width="1.6" stroke-dasharray=".1 4.2" stroke-linecap="round"/>
${letter('#B8606C', ' opacity=".7" transform="translate(.8 .9)"')}${letter('#3E111A')}
<ellipse cx="-24" cy="-30" rx="13" ry="5" fill="#fff" opacity=".2" transform="rotate(-38 -24 -30)"/></svg>`;

const css = `
:root{--ivory:#F7F2EA;--paper:#FDFBF7;--ink:#2E2522;--soft:#4E443B;--taupe:#7A6248;--line:#CDBBA6;--bordeaux:#5A1E29;--dark:#3A1219}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100svh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;padding:36px 18px;background:radial-gradient(120% 90% at 50% 0,#FBF8F2,var(--ivory) 45%,#EDE3D4);color:var(--ink);font:18px/1.55 'EB Garamond',Georgia,serif}
.logo{text-align:center;text-decoration:none;color:var(--ink);line-height:1}
.logo b{display:block;font:500 clamp(22px,6.4vw,30px)/1 'Cormorant Garamond',Georgia,serif;letter-spacing:.24em;margin-right:-.24em;white-space:nowrap}
.logo small{display:block;margin-top:9px;font-size:12px;letter-spacing:.4em;margin-right:-.4em;color:var(--taupe)}
main{position:relative;width:100%;max-width:440px;background:var(--paper);border:1px solid #E0D3C1;box-shadow:0 1px 2px rgba(58,18,25,.08),0 24px 50px -22px rgba(58,18,25,.38)}
.flap{display:block;width:calc(100% + 2px);height:124px;margin:-1px -1px 0;filter:drop-shadow(0 4px 6px rgba(58,18,25,.28))}
.seal{position:absolute;left:50%;top:74px;width:100px;height:100px;margin-left:-50px}
.in{padding:66px clamp(22px,8vw,44px) 34px}
h1{margin:0;text-align:center;font:400 38px/1.15 'Cormorant Garamond',Georgia,serif}
.sub{margin:8px 0 26px;text-align:center;color:var(--soft)}
form{margin:0}
label{display:block;margin-bottom:7px;font-size:16px;color:var(--soft)}
.box{width:100%;height:52px;padding:0 16px;font:20px/1 'EB Garamond',Georgia,serif;color:var(--ink);background:#fff;border:1px solid #A58F77;border-radius:0;-webkit-appearance:none;appearance:none}
.box+label{margin-top:16px}
.box:focus{outline:2px solid var(--bordeaux);outline-offset:0;border-color:var(--bordeaux)}
.box[aria-invalid]{border-color:#8B1E2B}
.wrong{display:flex;gap:10px;margin:0 0 20px;padding:12px 14px;background:#F9E4E2;border-left:3px solid #8B1E2B;color:#5E1420;font-size:17px;line-height:1.4}
.wrong svg{flex:none;width:20px;height:20px;margin-top:2px}
button{display:block;width:100%;height:54px;margin-top:18px;border:1px solid var(--bordeaux);background:var(--bordeaux);color:#F7F2EA;font:15px/1 'EB Garamond',Georgia,serif;letter-spacing:.18em;cursor:pointer;transition:background .2s}
button:hover{background:var(--dark)}
button:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid var(--bordeaux);outline-offset:3px}
details{margin-top:22px;text-align:center;font-size:16px;color:var(--soft)}
summary{display:inline-block;padding:4px 6px;cursor:pointer;list-style:none;color:var(--bordeaux);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}
summary::-webkit-details-marker{display:none}
details p,.steps{margin:10px 0 0;padding:14px 16px;background:#F5EEE3;text-align:left;line-height:1.5}
code{font:14px/1.4 ui-monospace,Menlo,Consolas,monospace;background:#fff;border:1px solid #E0D3C1;padding:2px 6px;white-space:nowrap}
.shop{font-size:16px;color:var(--soft);text-underline-offset:4px;text-decoration-thickness:1px;padding:4px 6px}
.shop:hover{color:var(--bordeaux)}
@media (max-height:860px){body{gap:20px;padding-block:22px}.flap{height:92px}.seal{top:50px;width:84px;height:84px;margin-left:-42px}.in{padding-top:52px;padding-bottom:26px}.sub{margin-bottom:18px}}
@media (prefers-reduced-motion:reduce){button{transition:none}}`;

const envelope = (title, inside) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#F7F2EA"><title>${esc(title)} · Admin · Lettres de Manam</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500&family=EB+Garamond:wght@400;500&family=Pinyon+Script&display=swap">
<style>${css}</style></head><body>
<a class="logo" href="/" aria-label="Lettres de Manam, to the shop"><b>LETTRES DE MANAM</b><small>PARIS · LONDON</small></a>
<main><svg class="flap" viewBox="0 0 440 124" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6A2431"/><stop offset="1" stop-color="#561C27"/></linearGradient></defs><path d="M0 0H440L220 124Z" fill="url(#paper)"/><path d="M30 8H410L220 115Z" fill="none" stroke="#E8D4AA" stroke-opacity=".45" vector-effect="non-scaling-stroke"/></svg>${seal}
<div class="in">${inside}</div></main>
<a class="shop" href="/">Back to the shop</a></body></html>`;

/** The sign-in form. next: the admin page to open afterwards (already checked). message: what went wrong. user: what they typed. */
export const signInPage = (next, message = '', user = '') => envelope('Sign in', `<h1>Welcome back</h1><p class="sub">Sign in to see your orders.</p>
${message ? `<p class="wrong" id="wrong" role="alert"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10 5.5v5.5M10 13.6v.9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>${esc(message)}</span></p>` : ''}
<form method="post" action="/admin/login" novalidate><input type="hidden" name="next" value="${esc(next)}">
<label for="username">Username or email</label><input class="box" type="text" id="username" name="username" value="${esc(user)}" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required maxlength="160"${user ? '' : ' autofocus'}${message ? ' aria-invalid="true" aria-describedby="wrong"' : ''}>
<label for="password">Password</label><input class="box" type="password" id="password" name="password" autocomplete="current-password" required maxlength="500"${user ? ' autofocus' : ''}${message ? ' aria-invalid="true" aria-describedby="wrong"' : ''}>
<button type="submit">SIGN IN</button></form>
<details><summary>Forgot your sign-in?</summary><p>On the computer or server where the shop runs, the username is the <code>ADMIN_USER</code> line in the file <code>.env</code>. For a new password, run <code>npm run admin-password</code> in the shop&rsquo;s folder. Then restart the shop.</p></details>`);

/** Shown instead of the form while no password has been set. */
export const lockedPage = () => envelope('Locked', `<h1>Not open yet</h1><p class="sub">Admin has no username or no password yet, so nobody can sign in.</p>
<p class="steps">Fill in the <code>ADMIN_USER</code> line in the file <code>.env</code>, run <code>npm run admin-password</code> in the shop&rsquo;s folder, then restart the shop.</p>`);
