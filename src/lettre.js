// Lettres de Manam · digital "opening letter" invitation.
// lettre.html?d=bordeaux|olive|avion|riviera  &to=Guest%20Name  (the guest's name shows on the envelope)
(async () => {
'use strict';
const q = new URLSearchParams(location.search);

/* ───────── the couple's details (the demo couple; a real order fills these in) ───────── */
const W = {
  name1: 'Élise', name2: 'Henri', initials: ['E', 'H'],
  when: '2027-08-14T16:00:00',
  dateBig: '14 · 08 · 2027', dateLine: 'Saturday, the fourteenth of August', timeLine: 'at four o’clock in the afternoon',
  hosts: 'Together with their families',
  request: 'request the pleasure of your company at the celebration of their marriage',
  venue: 'Château de Valmont', town: 'Paris, France', address: 'Château de Valmont, Île-de-France',
  replyBy: '1 June',
  programme: [
    ['rings', '16:00', 'The ceremony', 'in the château gardens'],
    ['glasses', '17:30', 'Champagne', 'on the south terrace'],
    ['candle', '19:30', 'Dinner', 'in the orangerie'],
    ['music', '22:00', 'Dancing', 'until the stars give up'],
  ],
  story: [
    ['2019', 'The first hello', 'A borrowed umbrella on a rainy Tuesday, and a coffee that lasted four hours.'],
    ['2022', 'Home', 'Two names on one letterbox, one very stubborn cat and far too many books.'],
    ['2026', 'The question', 'A quiet morning, a small box, and the easiest answer either of us ever gave.'],
  ],
  attire: { code: 'blacktie', colours: ['champagne', 'sage', 'dustyblue', 'navy'], avoid: 'white & ivory', note: '' },
  faq: [
    ['Dress code', 'Black tie optional. Soft colours are lovely; we kindly ask you to leave white to the bride.'],
    ['Where to stay', 'We have reserved rooms at two hotels nearby. Mention our names when you book and you will receive the wedding rate.'],
    ['Children', 'We love your little ones, but this will be an evening for grown-ups.'],
    ['Gifts', 'Your presence is the greatest gift. If you wish to give something, a contribution to our honeymoon would be treasured.'],
  ],
};
Object.assign(W, { thanks: [], photos: 0, video: '', gallery: '', opensOn: '' });
const THEMES = {
  bordeaux: {
    title: 'La Lettre Bordeaux',
    v: { env: '#6E1F2B', env2: '#521722', flap: '#7A2532', edge: '#F1E4D2', paper: '#F8F1E6', paper2: '#F1E5D5', ink: '#5A1E29', soft: '#8A6656', accent: '#A9824F', backdrop: '#1E090D', onenv: '#F5E8D8' },
    seal: { wax: '#EEE3CF', wax2: '#C7B391', hi: '#FFFCF4', motif: 'sprig' },
    edge: 'eyelet', lining: 'stripes',
  },
  olive: {
    title: 'La Lettre Olive',
    v: { env: '#5B6340', env2: '#474E31', flap: '#656D48', edge: '#D2B26A', paper: '#F6F1E3', paper2: '#ECE5D0', ink: '#3F4529', soft: '#787355', accent: '#B0904F', backdrop: '#181A0F', onenv: '#F3EEDD' },
    seal: { wax: '#D9B86E', wax2: '#957131', hi: '#FFF2C8', motif: 'olive' },
    edge: 'foil', lining: 'leaves',
  },
  avion: {
    title: 'La Lettre Par Avion',
    v: { env: '#F3EDE1', env2: '#E2D9C6', flap: '#F7F2E8', edge: '#B23A3A', paper: '#FBF8F1', paper2: '#F0EADD', ink: '#2B3A63', soft: '#6B6876', accent: '#B23A3A', backdrop: '#121A2D', onenv: '#2B3A63' },
    seal: { wax: '#B8363C', wax2: '#76171E', hi: '#F0A0A0', motif: 'laurel' },
    edge: 'airmail', lining: 'airmail',
  },
  riviera: {
    title: 'La Lettre Riviera',
    v: { env: '#1F2A44', env2: '#161E34', flap: '#27324F', edge: '#D9B57A', paper: '#FBF4EA', paper2: '#F3E6D5', ink: '#2C3350', soft: '#8A6E64', accent: '#C08D52', backdrop: '#0B1020', onenv: '#F7E9D6' },
    seal: { wax: '#E4C68E', wax2: '#A67C42', hi: '#FFF3D6', motif: 'palm' },
    edge: 'lights', lining: 'sunset',
  },
};
/* ───────── turning the couple's order into the letter ───────── */
function fromDetails(d, keepDemo) {
  const out = {}, str = (v, n = 120) => String(v || '').trim().slice(0, n);
  const set = (k, v) => { if (v) out[k] = v; };
  set('name1', str(d.name1, 40)); set('name2', str(d.name2, 40));
  if (out.name1 || out.name2) out.initials = [(out.name1 || W.name1)[0], (out.name2 || W.name2)[0]];
  if (/^\d{4}-\d{2}-\d{2}$/.test(d.date || '')) {
    const [y, m, dd] = d.date.split('-').map(Number), dt = new Date(y, m - 1, dd);
    out.dateBig = `${String(dd).padStart(2, '0')} · ${String(m).padStart(2, '0')} · ${y}`;
    out.dateLine = `${DAYS[dt.getDay()]}, the ${ORD[dd]} of ${MONTHS[m - 1]}`;
    out.when = `${d.date}T${/^\d{2}:\d{2}$/.test(d.time || '') ? d.time : '16:00'}:00`;
  }
  if (/^\d{2}:\d{2}$/.test(d.time || '')) { out.timeLine = timeWords(d.time); if (out.when) out.when = out.when.slice(0, 11) + d.time + ':00'; else out.when = W.when.slice(0, 11) + d.time + ':00'; }
  else if (!keepDemo) out.timeLine = '';
  set('venue', str(d.venue, 80)); set('town', str(d.town, 80));
  if (out.venue || out.town || d.address) out.address = str(d.address, 160) || [out.venue || W.venue, out.town || W.town].join(', ');
  set('hosts', str(d.hosts, 90));
  if (/^\d{4}-\d{2}-\d{2}$/.test(d.rsvpBy || '')) { const [, m, dd] = d.rsvpBy.split('-').map(Number); out.replyBy = `${dd} ${MONTHS[m - 1][0].toUpperCase() + MONTHS[m - 1].slice(1)}`; } else if (!keepDemo) out.replyBy = '';
  const lines = (t, max) => String(t || '').split(/\n/).map((x) => x.trim()).filter(Boolean).slice(0, max);
  const prog = lines(d.programme, 8).map((l, i) => {
    const m = l.match(/^(\d{1,2})[:.h](\d{2})\s*[-–·|,]?\s*(.*)$/);
    const time = m ? `${m[1].padStart(2, '0')}:${m[2]}` : '', rest = m ? m[3] : l;
    const [title, ...place] = rest.split(/\s+[-–·|]\s+|,\s*/);
    const ic = /ceremon|church|vow|ring/i.test(rest) ? 'rings' : /champagne|cocktail|drink|aperitiv|apéritif|toast/i.test(rest) ? 'glasses' : /dinner|lunch|supper|dîner|meal/i.test(rest) ? 'candle' : /danc|party|music|band|dj/i.test(rest) ? 'music' : ['rings', 'glasses', 'candle', 'music'][i % 4];
    return [ic, time, str(title, 60), str(place.join(', '), 80)];
  });
  if (prog.length || !keepDemo) out.programme = prog;
  const story = lines(d.story, 6).map((l) => { const parts = l.split(/\s+[-–|·]\s+/); const y = /^\d{4}$/.test(parts[0]) ? parts.shift() : ''; return [y, str(parts.length > 1 ? parts.shift() : '', 60), str(parts.join(' – ') || l, 300)]; });
  if (story.length || !keepDemo) out.story = story;
  const faq = lines(d.details, 8).map((l) => { const i = l.indexOf(':'); return i > 0 ? [str(l.slice(0, i), 50), str(l.slice(i + 1), 400)] : ['Good to know', str(l, 400)]; });
  if (faq.length || !keepDemo) out.faq = faq;
  // a personal note: from the server for this guest, or in the preview the first one written
  if (d.note) out.guestNote = str(d.note, 400);
  else if (d.guestNotes) { const first = String(d.guestNotes).split('\n').find((l) => l.indexOf(':') > 0); if (first) { out.guestNote = str(first.slice(first.indexOf(':') + 1), 400); out.noteName = str(first.slice(0, first.indexOf(':')), 60); } }
  else if (!keepDemo) out.guestNote = '';
  out.wishes = Boolean(d.wishes);
  const AA = window.AttireArt;
  if (AA && AA.CODES[d.attireCode]) out.attire = { code: d.attireCode, colours: String(d.attireColours || '').split(',').filter((x) => AA.colourOf(x)).slice(0, 6), avoid: str(d.attireAvoid, 40), note: str(d.attireNote, 60) };
  else if (!keepDemo) out.attire = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(d.opensOn || '')) out.opensOn = d.opensOn;
  out.video = /^https:\/\/(www\.youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/)/.test(d.video || '') ? d.video : '';
  out.thanks = lines(d.thanks, 6).map((x) => str(x, 600));
  out.gallery = /^https:\/\//.test(d.gallery || '') ? str(d.gallery, 300) : '';
  out.photos = Math.max(0, Math.min(24, Number(d.photos) || 0));
  // the newspaper's menu: one course per line, "Course: dish"
  const menu = lines(d.menu, 6).map((l) => { const i = l.indexOf(':'); return i > 0 ? [str(l.slice(0, i), 40), str(l.slice(i + 1), 140)] : ['', str(l, 140)]; });
  if (menu.length || !keepDemo) out.menu = menu;
  return out;
}
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth', 'twenty-first', 'twenty-second', 'twenty-third', 'twenty-fourth', 'twenty-fifth', 'twenty-sixth', 'twenty-seventh', 'twenty-eighth', 'twenty-ninth', 'thirtieth', 'thirty-first'];
function timeWords(t) {
  const [h, m] = t.split(':').map(Number), hw = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'][h % 12];
  const part = h < 12 ? 'in the morning' : h < 17 ? 'in the afternoon' : 'in the evening';
  if (h === 12 && m === 0) return 'at noon';
  if (m === 0) return `at ${hw} o’clock ${part}`;
  if (m === 30) return `at half past ${hw} ${part}`;
  if (m === 15) return `at a quarter past ${hw} ${part}`;
  return `at ${h % 12 || 12}:${String(m).padStart(2, '0')} ${part}`;
}
const JOURNAL = (window.Journal && window.Journal.DESIGNS) || {};
const known = (k) => Boolean(THEMES[k] || JOURNAL[k]);
let key = known(q.get('d')) ? q.get('d') : 'bordeaux';
// a private example in another language (lettre-sq.js): its own couple, and the page's words translated
const EX = !q.has('id') && !q.has('preview') && Object.hasOwn(window.LETTRE_EXAMPLES || {}, q.get('ex') || '') ? window.LETTRE_EXAMPLES[q.get('ex')] : null;
const t = (s) => (EX && EX.words[s]) || s;
const orderId = (q.get('id') || '').replace(/[^\w-]/g, '').slice(0, 40);
// the example letters show what a guest's personal note looks like when a name is in the link
if (!orderId && !q.has('preview') && (q.get('to') || '').trim()) W.guestNote = 'We could not imagine the day without you. Save us a dance, and bring your best shoes.';
const isPreview = q.has('preview');
if (EX) { key = 'bordeaux'; Object.assign(W, EX.w); document.documentElement.lang = EX.lang; document.title = EX.title; }
let live = null;
if (orderId) {
  try { const r = await fetch('/api/lettre?id=' + encodeURIComponent(orderId) + (q.get('to') ? '&to=' + encodeURIComponent(q.get('to')) : '')); if (!r.ok) throw new Error(); live = await r.json(); } catch {
    document.getElementById('cover').remove(); document.body.classList.add('opened');
    document.getElementById('letter').innerHTML = '<section style="min-height:100vh;display:flex;flex-direction:column;justify-content:center"><div class="kicker">Lettres de Manam</div><h2>Letter not found</h2><p class="body">This invitation link is not active. Please check the link you received.</p></section>';
    return;
  }
} else if (isPreview) {
  // the order page sends the couple's wording as they type
  live = await new Promise((res) => {
    addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.lettre) res(e.data.lettre); });
    parent.postMessage({ lettreReady: true }, location.origin);
  });
}
if (live) { if (known(live.design)) key = live.design; Object.assign(W, fromDetails(live.w || {}, isPreview && !(live.w && (live.w.name1 || live.w.name2)))); }
else if (key === 'riviera') Object.assign(W, { when: '2027-08-14T18:00:00', timeLine: 'at six o’clock in the evening', venue: 'Villa Belle Rive', town: 'Nice, France', address: 'Villa Belle Rive, Nice, France',
  programme: [['rings', '18:00', 'The ceremony', 'on the terrace above the sea'], ['glasses', '19:00', 'Aperitivo', 'as the sun goes down'], ['candle', '20:30', 'Dinner', 'under the string lights'], ['music', '22:30', 'Dancing', 'until the stars give up']] });
// demo extras for the shop page: ?sealed=YYYY-MM-DD, ?thanks, ?video
if (!live && !isPreview) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(q.get('sealed') || '')) W.opensOn = q.get('sealed');
  else if (q.get('sealed') === 'demo') { const d = new Date(Date.now() + 40 * 86400e3); W.opensOn = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  if (q.has('video')) W.video = 'demo';
  if (q.has('thanks')) Object.assign(W, { demoThanks: true, thanks: ['Thank you for dancing, laughing and crying happy tears with us. Our wedding was more beautiful than we ever imagined, because you were there.', 'Here are a few of our favourite moments. With all our love.'], photos: 6 });
}
if (isPreview && live && live.w && /^\d{4}-\d{2}-\d{2}$/.test(live.w.opensOn || '')) W.opensOn = live.w.opensOn;
if (isPreview && live && live.w && live.w.video) W.video = 'demo';
const sealedUntil = live && live.sealed ? new Date(live.w.opensOn + 'T00:00:00').getTime()
  : W.opensOn && !isPreview ? new Date(W.opensOn + 'T00:00:00').getTime() : 0;
const isSealed = sealedUntil > Date.now();
const afterWedding = Date.now() > new Date(W.when).getTime() + 20 * 3600e3;
const thanksMode = !isSealed && (W.demoThanks || (afterWedding && (W.thanks.length || W.photos)));
const guest0 = (q.get('to') || '').trim().slice(0, 60);
if (JOURNAL[key]) {
  // the wedding newspaper: its own page, same link, same replies
  window.Journal.render({ W, key, guest: guest0, orderId, isPreview, live, thanksMode, isSealed, sealedUntil, skipIntro: q.has('open'),
    photoSrc: (i) => `/api/lettre/photo?id=${encodeURIComponent(orderId)}&n=${i}` });
  return;
}
const T = THEMES[key];
const guest = (q.get('to') || '').trim().slice(0, 60);
const root = document.documentElement;
for (const [k, v] of Object.entries(T.v)) root.style.setProperty('--' + k, v);
document.querySelector('meta[name=viewport]').insertAdjacentHTML('afterend', `<meta name="theme-color" content="${T.v.env2}">`);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let uid = 0;

/* ───────── little drawings ───────── */
function rng(seed) { let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
function blob(r, n, amp, seed) {
  const R = rng(seed), p = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, rr = r + (R() - 0.5) * amp; p.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let d = `M${mid(p[n - 1], p[0]).map((v) => v.toFixed(1)).join(' ')}`;
  for (let i = 0; i < n; i++) { const m = mid(p[i], p[(i + 1) % n]); d += ` Q${p[i][0].toFixed(1)} ${p[i][1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`; }
  return d + 'Z';
}
const MOTIF = {
  sprig: (c) => `<g transform="translate(0 -9)"><path d="M0 12 C-15 4 -16 -13 -7 -25 C-5 -11 -3 -1 0 12Z" fill="${c}"/>
    <path d="M0 12 C0 0 4 -13 13 -21" fill="none" stroke="${c}" stroke-width="1.4" stroke-linecap="round"/>
    ${[[3, -2], [6, -9], [10, -15]].map(([x, y], i) => `<path d="M${x} ${y} q5 -1 7 3" fill="none" stroke="${c}" stroke-width="1" />
      <path d="M${x + 4.5} ${y + 2.5} q2.6 -3 5.2 0 l.6 3.2 q-3.2 -1.4 -6.4 0Z" fill="${c}"/>`).join('')}</g>`,
  olive: (c) => { let s = `<path d="M-21 13 Q-2 4 19 -17" fill="none" stroke="${c}" stroke-width="1.4" stroke-linecap="round"/>`;
    [[-14, 9, -1], [-8, 6, 1], [-2, 2, -1], [4, -2, 1], [9, -7, -1], [14, -12, 1]].forEach(([x, y, sd]) => {
      s += `<ellipse cx="${x + sd * 3}" cy="${y - sd * 4}" rx="8" ry="2.6" fill="${c}" transform="rotate(${sd > 0 ? -70 : -15} ${x + sd * 3} ${y - sd * 4})"/>`; });
    return s + `<ellipse cx="-3" cy="10" rx="3.2" ry="4.2" fill="${c}"/><ellipse cx="6" cy="5" rx="3" ry="4" fill="${c}"/>`; },
  palm: (c) => { let s = `<path d="M-15 14 Q-4 -4 17 -17" fill="none" stroke="${c}" stroke-width="1.5" stroke-linecap="round"/>`;
    for (let i = 1; i < 9; i++) { const t = i / 9, x = (1 - t) * (1 - t) * -15 + 2 * (1 - t) * t * -4 + t * t * 17, y = (1 - t) * (1 - t) * 14 + 2 * (1 - t) * t * -4 + t * t * -17, L = 11 - i * 0.6;
      s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} q${(-L * 0.3).toFixed(1)} ${(-L * 0.5).toFixed(1)} ${(-L * 0.9).toFixed(1)} ${(-L * 0.55).toFixed(1)} M${x.toFixed(1)} ${y.toFixed(1)} q${(L * 0.55).toFixed(1)} ${(L * 0.2).toFixed(1)} ${(L * 0.85).toFixed(1)} ${(L * 0.75).toFixed(1)}" fill="none" stroke="${c}" stroke-width="1.1" stroke-linecap="round"/>`; }
    return s; },
  laurel: (c) => { let s = '';
    for (const sd of [-1, 1]) { s += `<path d="M${sd * 4} 30 A30 30 0 0 ${sd > 0 ? 0 : 1} ${sd * 26} -14" fill="none" stroke="${c}" stroke-width="1.1"/>`;
      for (let i = 0; i < 7; i++) { const a = Math.PI / 2 + sd * (0.25 + i * 0.27), x = Math.cos(a) * 30 * -sd * -sd, y = Math.sin(a) * 30;
        const xx = sd * Math.abs(Math.cos(a) * 30); s += `<ellipse cx="${xx.toFixed(1)}" cy="${y.toFixed(1)}" rx="4.6" ry="1.8" fill="${c}" transform="rotate(${(sd * (a * 57.3 - 90) + (sd > 0 ? 50 : -50)).toFixed(0)} ${xx.toFixed(1)} ${y.toFixed(1)})"/>`; } }
    return s; },
};
function sealSVG(s, initials) {
  const id = 'sl' + (++uid), body = blob(54, 26, 7, 11), half = (side) => side < 0
    ? '-80,-80 2,-80 -3,-40 4,-14 -4,8 3,30 -2,80 -80,80' : '2,-80 80,-80 80,80 -2,80 3,30 -4,8 4,-14 -3,-40';
  const big = s.motif === 'laurel';
  const art = (c, dx, dy) => `<g transform="translate(${dx} ${dy})">${big ? `<g transform="scale(1.02)">${MOTIF.laurel(c)}</g>` : `<g transform="translate(0 -6) scale(.9)">${MOTIF[s.motif](c)}</g>`}
    <text y="${big ? 8 : 25}" text-anchor="middle" font-family="Pinyon Script, cursive" font-size="${big ? 27 : 18}" fill="${c}">${esc(initials[0])}${big ? '' : ' '}${big ? '<tspan font-size="16" dx="1" dy="-2">&amp;</tspan>' : '&amp; '}${big ? `<tspan dx="1" dy="2">${esc(initials[1])}</tspan>` : esc(initials[1])}</text></g>`;
  const inner = `<path d="${body}" fill="url(#${id}w)"/>
    <circle r="40" fill="url(#${id}p)"/><circle r="40" fill="none" stroke="${s.hi}" stroke-opacity=".55" stroke-width="1.3" transform="translate(.9 1.1)"/>
    <circle r="40" fill="none" stroke="${s.wax2}" stroke-width="1.6"/><circle r="35" fill="none" stroke="${s.wax2}" stroke-opacity=".7" stroke-width="1.6" stroke-dasharray=".1 4.2" stroke-linecap="round"/>
    ${art(s.hi, 0.8, 0.9).replace('<g ', '<g opacity=".7" ')}${art(s.wax2, -0.5, -0.6)}${art(s.wax, 0, 0).replace('<g ', '<g opacity=".55" ')}
    <ellipse cx="-24" cy="-30" rx="13" ry="5" fill="#fff" opacity=".22" transform="rotate(-38 -24 -30)"/>`;
  return `<span class="ring"></span>${[-1, 1].map((side) => `<span class="half ${side < 0 ? 'l' : 'r'}"><svg viewBox="-64 -64 128 128" aria-hidden="true">
    <defs><radialGradient id="${id}w${side}" cx="36%" cy="30%" r="78%"><stop offset="0" stop-color="${s.hi}"/><stop offset=".38" stop-color="${s.wax}"/><stop offset="1" stop-color="${s.wax2}"/></radialGradient>
    <radialGradient id="${id}p${side}" cx="62%" cy="68%" r="75%"><stop offset="0" stop-color="${s.wax}"/><stop offset="1" stop-color="${s.wax2}"/></radialGradient>
    <filter id="${id}b${side}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.5"/></filter>
    <clipPath id="${id}c${side}"><polygon points="${half(side)}"/></clipPath></defs>
    <g clip-path="url(#${id}c${side})"><path d="${body}" fill="#000" opacity=".38" transform="translate(2 5)" filter="url(#${id}b${side})"/>
    ${inner.replaceAll(`#${id}w`, `#${id}w${side}`).replaceAll(`#${id}p`, `#${id}p${side}`)}</g></svg></span>`).join('')}`;
}
const ICON = {
  rings: '<circle cx="11" cy="17" r="7"/><circle cx="18" cy="17" r="7"/><path d="M8 5 l3 4 l3 -4 l-1.5 -2 h-3Z"/>',
  glasses: '<path d="M6 3 h7 l-1 8 a2.5 2.5 0 0 1 -5 0Z M9.5 13.5 V22 M6.5 22 h6"/><path d="M15 3 h7 l-1 8 a2.5 2.5 0 0 1 -5 0Z M18.5 13.5 V22 M15.5 22 h6"/><path d="M14 2 l-.5 -1.5 M16.5 1.5 l.8 -1.2"/>',
  candle: '<path d="M10 11 h8 v15 h-8Z"/><path d="M14 11 V8"/><path d="M14 2 C16.5 4.5 16.5 7 14 8 C11.5 7 11.5 4.5 14 2Z"/><path d="M6 26 h16"/>',
  music: '<path d="M11 21 V6 L22 3 V18"/><ellipse cx="8.5" cy="21" rx="3" ry="2.3"/><ellipse cx="19.5" cy="18" rx="3" ry="2.3"/><path d="M11 10 L22 7"/>',
};
const icon = (n) => `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${ICON[n]}</svg>`;
const flourish = `<svg class="rule" viewBox="0 0 64 12" aria-hidden="true"><path d="M2 6 H24 M40 6 H62" stroke="currentColor" stroke-width=".8"/><path d="M32 1 L37 6 L32 11 L27 6Z" fill="none" stroke="currentColor" stroke-width=".8"/><circle cx="32" cy="6" r="1.3" fill="currentColor"/></svg>`;

function sunsetSVG(w, h, lights = true) {
  const id = 'ss' + (++uid), hz = h * 0.6;
  const palm = (x, base, tall, lean, flip) => {
    const top = [x + lean, base - tall]; let s = `<path d="M${x - 4} ${base} Q${x + lean * 0.2} ${base - tall * 0.5} ${top[0] - 1.6} ${top[1]} L${top[0] + 1.6} ${top[1]} Q${x + lean * 0.2 + 3} ${base - tall * 0.5} ${x + 4} ${base}Z" fill="#141A2C"/>`;
    for (let i = 0; i < 9; i++) { const a = -Math.PI + (i / 8) * Math.PI * 1.05 + (flip ? 0.1 : -0.1), L = tall * (0.36 + ((i * 7) % 5) * 0.03), ex = top[0] + Math.cos(a) * L, ey = top[1] + Math.sin(a) * L * 0.55 + L * 0.28;
      const cx = top[0] + Math.cos(a) * L * 0.5, cy = top[1] + Math.sin(a) * L * 0.5 - 8;
      s += `<path d="M${top[0]} ${top[1]} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)} Q${(cx + 3).toFixed(1)} ${(cy + 9).toFixed(1)} ${top[0]} ${top[1] + 3}Z" fill="#141A2C"/>`; }
    return s; };
  let bulbs = '';
  if (lights) for (const [y0, sag, off] of [[h * 0.1, h * 0.16, 0], [h * 0.04, h * 0.2, 0.5]]) {
    let d = `M-10 ${y0}`; const n = 9; d += ` Q${w / 2} ${y0 + sag * 2} ${w + 10} ${y0}`;
    bulbs += `<path d="${d}" fill="none" stroke="#0E1322" stroke-width="1.1" opacity=".8"/>`;
    for (let i = 0; i <= n; i++) { const t = (i + off) / (n + 1), x = (1 - t) * (1 - t) * -10 + 2 * (1 - t) * t * (w / 2) + t * t * (w + 10), y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag * 2) + t * t * y0;
      bulbs += `<circle cx="${x.toFixed(1)}" cy="${(y + 4).toFixed(1)}" r="13" fill="url(#${id}g)"/><circle cx="${x.toFixed(1)}" cy="${(y + 4).toFixed(1)}" r="2.3" fill="#FFF4D2"/>`; }
  }
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true">
  <defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26315A"/><stop offset=".45" stop-color="#7C5276"/><stop offset=".78" stop-color="#D9826A"/><stop offset="1" stop-color="#F4BE84"/></linearGradient>
  <linearGradient id="${id}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C77C6C"/><stop offset=".25" stop-color="#5D4A6B"/><stop offset="1" stop-color="#1D2440"/></linearGradient>
  <radialGradient id="${id}g"><stop offset="0" stop-color="#FFE3A3" stop-opacity=".85"/><stop offset=".3" stop-color="#FFD68A" stop-opacity=".3"/><stop offset="1" stop-color="#FFD68A" stop-opacity="0"/></radialGradient>
  <radialGradient id="${id}sun" cx=".5" cy="1" r=".5"><stop offset="0" stop-color="#FFF0C4"/><stop offset=".5" stop-color="#FFD08A" stop-opacity=".8"/><stop offset="1" stop-color="#FFB27A" stop-opacity="0"/></radialGradient></defs>
  <rect width="${w}" height="${hz}" fill="url(#${id}s)"/>
  <ellipse cx="${w * 0.56}" cy="${hz}" rx="${w * 0.42}" ry="${h * 0.22}" fill="url(#${id}sun)"/>
  <path d="M${w * 0.56 - 24} ${hz} A24 24 0 0 1 ${w * 0.56 + 24} ${hz}Z" fill="#FFE7B0"/>
  <rect y="${hz}" width="${w}" height="${h - hz}" fill="url(#${id}m)"/>
  ${Array.from({ length: 9 }, (_, i) => `<rect x="${(w * 0.56 - 30 + ((i * 13) % 20)).toFixed(0)}" y="${(hz + 6 + i * 7).toFixed(0)}" width="${(60 - i * 5).toFixed(0)}" height="1.6" rx=".8" fill="#FFD9A0" opacity="${(0.75 - i * 0.07).toFixed(2)}"/>`).join('')}
  <path d="M0 ${hz} L${w * 0.2} ${hz - 9} L${w * 0.32} ${hz - 4} L${w * 0.42} ${hz}Z" fill="#4A3A5C" opacity=".7"/>
  <path d="M0 ${h} L0 ${h * 0.86} Q${w * 0.3} ${h * 0.82} ${w * 0.5} ${h * 0.87} T${w} ${h * 0.84} L${w} ${h}Z" fill="#141A2C"/>
  ${palm(w * 0.08, h * 0.95, h * 0.62, w * 0.07, false)}${palm(w * 0.2, h * 0.96, h * 0.46, w * 0.03, false)}${palm(w * 0.9, h * 0.95, h * 0.68, -w * 0.08, true)}
  ${bulbs}</svg>`;
}
function stampSVG() {
  let perf = ''; for (let i = 0; i <= 10; i++) { perf += `<circle cx="${i * 7}" cy="0" r="2.2"/><circle cx="${i * 7}" cy="84" r="2.2"/>`; }
  for (let i = 0; i <= 12; i++) { perf += `<circle cx="0" cy="${i * 7}" r="2.2"/><circle cx="70" cy="${i * 7}" r="2.2"/>`; }
  return `<svg viewBox="-6 -6 82 96" width="78" height="92" aria-hidden="true"><defs><mask id="pf"><rect x="-6" y="-6" width="82" height="96" fill="#fff"/><g fill="#000">${perf}</g></mask></defs>
  <g mask="url(#pf)"><rect x="0" y="0" width="70" height="84" fill="#FBF6EC" stroke="#D8CDB8" stroke-width=".6"/></g>
  <rect x="6" y="6" width="58" height="72" fill="#E9D7C9"/><rect x="6" y="6" width="58" height="72" fill="none" stroke="var(--ink)" stroke-width=".6"/>
  <g transform="translate(35 38) scale(1.15)" color="var(--accent)">${MOTIF.sprig('#B23A3A')}</g>
  <text x="35" y="72" text-anchor="middle" font-family="Libre Caslon Text, serif" font-size="6.5" letter-spacing="1.5" fill="#2B3A63">PARIS 2027</text></svg>`;
}
function postmarkSVG() {
  return `<svg viewBox="0 0 150 80" width="150" height="80" aria-hidden="true" fill="none" stroke="#2B3A63" stroke-opacity=".55">
  <circle cx="40" cy="40" r="32" stroke-width="1.2"/><circle cx="40" cy="40" r="25" stroke-width=".6"/>
  <path id="pmA" d="M16 40 A24 24 0 0 1 64 40"/><text font-family="Libre Caslon Text, serif" font-size="7.5" letter-spacing="1.6" fill="#2B3A63" fill-opacity=".6" stroke="none"><textPath href="#pmA" startOffset="50%" text-anchor="middle">PAR AVION</textPath></text>
  <text x="40" y="47" text-anchor="middle" font-family="Libre Caslon Text, serif" font-size="8" fill="#2B3A63" fill-opacity=".6" stroke="none">14 AOÛT</text>
  ${[0, 1, 2, 3, 4].map((i) => `<path d="M76 ${24 + i * 8} q9 -5 18 0 t18 0 t18 0 t18 0" stroke-width="1.1"/>`).join('')}</svg>`;
}
function garland(leafC, oliveC) {
  // a hanging olive garland: leaves follow the curve, a few olives tucked in
  let g = '<path d="M-104 -14 Q0 34 104 -14" fill="none" stroke="' + leafC + '" stroke-width="1.1"/>';
  const P = (t) => [(1 - t) * (1 - t) * -104 + t * t * 104, (1 - t) * (1 - t) * -14 + 2 * (1 - t) * t * 34 + t * t * -14];
  for (let i = 0; i <= 22; i++) {
    const t = 0.03 + i * 0.043, [x, y] = P(t), [x2, y2] = P(t + 0.01), a = Math.atan2(y2 - y, x2 - x) * 57.3, sd = i % 2 ? 1 : -1;
    const ox = x + Math.cos((a + sd * 90) / 57.3) * 4.5, oy = y + Math.sin((a + sd * 90) / 57.3) * 4.5;
    g += `<ellipse cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" rx="8.5" ry="2.6" fill="${leafC}" opacity="${0.75 + (i % 3) * 0.1}" transform="rotate(${(a + sd * 35).toFixed(0)} ${ox.toFixed(1)} ${oy.toFixed(1)})"/>`;
  }
  for (const t of [0.22, 0.5, 0.78]) { const [x, y] = P(t); g += `<ellipse cx="${(x - 3).toFixed(1)}" cy="${(y + 6).toFixed(1)}" rx="3.4" ry="4.4" fill="${oliveC}"/><ellipse cx="${(x + 4).toFixed(1)}" cy="${(y + 8).toFixed(1)}" rx="3" ry="4" fill="${oliveC}" opacity=".85"/>`; }
  return `<svg viewBox="-112 -26 224 70" width="240" height="75" aria-hidden="true">${g}</svg>`;
}
function manorSVG() {
  return `<svg class="venue-art" viewBox="0 0 330 150" fill="none" stroke="currentColor" stroke-width=".9" aria-hidden="true">
  <path d="M10 140 H320"/><path d="M95 140 V70 H235 V140"/><path d="M90 70 L110 42 H220 L240 70"/><path d="M150 42 V30 H180 V42"/><path d="M165 30 V22"/><circle cx="165" cy="20" r="2"/>
  <path d="M40 140 V86 H95 M235 86 H290 V140"/><path d="M36 86 L50 66 H95 M235 66 H280 L294 86"/>
  ${[110, 132, 154, 176, 198].map((x) => `<path d="M${x} 136 V112 a6 6 0 0 1 12 0 V136"/><path d="M${x} 96 V82 H${x + 12} V96Z"/>`).join('')}
  ${[50, 70, 245, 265].map((x) => `<path d="M${x} 130 V108 H${x + 12} V130Z"/>`).join('')}
  ${[123, 165, 207].map((x) => `<path d="M${x - 5} 58 a5 5 0 0 1 10 0 V64 H${x - 5}Z"/>`).join('')}
  <path d="M150 140 L144 146 H186 L180 140"/>
  <path d="M10 140 C6 120 14 104 22 112 C24 96 38 100 34 116 C40 118 40 136 30 140"/><path d="M300 140 C296 116 306 100 314 110 C322 108 324 132 316 140"/></svg>`;
}
function villaSVG() {
  return `<svg class="venue-art" viewBox="0 0 330 150" fill="none" stroke="currentColor" stroke-width=".9" aria-hidden="true">
  <path d="M10 140 H320"/><path d="M70 140 V74 H260 V140"/><path d="M60 76 L165 44 L270 76"/>
  ${[86, 122, 158, 194, 230].map((x) => `<path d="M${x} 140 V108 a7 7 0 0 1 14 0 V140"/><path d="M${x + 2} 96 V84 H${x + 12} V96Z"/>`).join('')}
  <path d="M70 100 H260"/><path d="M155 62 a10 10 0 0 1 20 0"/>
  <path d="M30 140 Q34 100 26 70"/><path d="M26 70 q-18 -4 -24 10 M26 70 q-10 -14 -26 -10 M26 70 q4 -16 20 -16 M26 70 q16 -4 24 8 M26 70 q14 6 14 20"/>
  <path d="M300 140 Q296 96 306 62"/><path d="M306 62 q-18 -4 -24 10 M306 62 q-10 -14 -26 -10 M306 62 q4 -16 20 -16 M306 62 q16 -4 22 8 M306 62 q12 6 12 20"/></svg>`;
}
function monoSVG() {
  return `<svg class="mono" viewBox="0 0 110 130" aria-hidden="true" fill="none" stroke="currentColor"><ellipse cx="55" cy="65" rx="48" ry="58" stroke-width=".8"/><ellipse cx="55" cy="65" rx="43" ry="53" stroke-width=".4"/>
  <path d="M45 9 q10 -8 20 0 M45 121 q10 8 20 0" stroke-width=".8"/><text x="44" y="68" text-anchor="middle" font-family="Pinyon Script, cursive" font-size="44" fill="currentColor" stroke="none">${esc(W.initials[0])}</text>
  <text x="66" y="96" text-anchor="middle" font-family="Pinyon Script, cursive" font-size="44" fill="currentColor" stroke="none">${esc(W.initials[1])}</text></svg>`;
}

/* ───────── the envelope (drawn at the real size so scallops stay round) ───────── */
function liningCSS(kind) {
  const leaf = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36'><g fill='%23${'7E8558'}' opacity='.35'><ellipse cx='10' cy='10' rx='6' ry='2' transform='rotate(-35 10 10)'/><ellipse cx='27' cy='26' rx='6' ry='2' transform='rotate(35 27 26)'/></g></svg>`).replace('%2523', '%23')}")`;
  return {
    stripes: `repeating-linear-gradient(90deg,#F5ECDF 0 9px,#E6CFC0 9px 10px,#F5ECDF 10px 13px,#E6CFC0 13px 14px)`,
    leaves: `${leaf},#F1EBDB`,
    airmail: `repeating-linear-gradient(135deg,#24345C 0 7px,#2D3F6C 7px 14px)`,
    sunset: `radial-gradient(circle at 30% 20%,rgba(255,240,200,.5) 0 1px,transparent 1.5px) 0 0/22px 22px,linear-gradient(#2A345C,#8B5A78 55%,#E59A74)`,
  }[kind];
}
function drawEnvelope(stage) {
  const w = stage.clientWidth, h = stage.clientHeight, fh = h * 0.6, tip = [w / 2, fh];
  const front = stage.querySelector('.front'), ff = stage.querySelector('.ff'), fb = stage.querySelector('.fb'), back = stage.querySelector('.back');
  const v = T.v;
  // pocket: two side flaps and a bottom flap
  const yS = 0, yC = h * 0.66;
  let strip = '';
  if (T.edge === 'airmail') {
    const per = 2 * (w + h), n = Math.round(per / 44);
    for (let i = 0; i < n; i++) { const c = i % 2 ? '#2B3A63' : '#B23A3A'; strip += `<g fill="${c}">`;
      const s = (i / n) * per, len = per / n * 0.62;
      const seg = (a) => { if (a < w) return [a, 0, 0]; if (a < w + h) return [w, a - w, 1]; if (a < 2 * w + h) return [w - (a - w - h), h, 2]; return [0, h - (a - 2 * w - h), 3]; };
      const [x, y, side] = seg(s);
      const tf = [`translate(${x} ${y})`, `translate(${x} ${y}) rotate(90)`, `translate(${x} ${y}) rotate(180)`, `translate(${x} ${y}) rotate(270)`][side];
      strip += `<path transform="${tf}" d="M0 0 h${len.toFixed(1)} l-10 14 h-${len.toFixed(1)}Z"/></g>`; }
  }
  
  front.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><defs>
    <linearGradient id="pk1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient>
    <linearGradient id="pk2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#000" stop-opacity=".1"/></linearGradient></defs>
    <path d="M0 ${yS} L${w / 2 - 6} ${yC} Q${w / 2} ${yC + 4} ${w / 2 + 6} ${yC} L${w} ${yS} L${w} ${h} L0 ${h}Z" fill="${v.env}"/>
    <path d="M0 ${yS} L${w / 2 - 6} ${yC} L0 ${h}Z" fill="url(#pk1)"/><path d="M${w} ${yS} L${w / 2 + 6} ${yC} L${w} ${h}Z" fill="url(#pk1)" transform="translate(${w} 0) scale(-1 1) translate(${-w} 0)" opacity=".7"/>
    <path d="M0 ${h} L${w / 2 - 8} ${yC + 6} Q${w / 2} ${yC} ${w / 2 + 8} ${yC + 6} L${w} ${h}Z" fill="${v.env2}" opacity=".55"/><path d="M0 ${h} L${w / 2 - 8} ${yC + 6} Q${w / 2} ${yC} ${w / 2 + 8} ${yC + 6} L${w} ${h}Z" fill="url(#pk2)"/>
    <path d="M0 ${yS} L${w / 2 - 6} ${yC} Q${w / 2} ${yC + 4} ${w / 2 + 6} ${yC} L${w} ${yS}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="1"/>
    <path d="M0 ${h} L${w / 2 - 8} ${yC + 6} Q${w / 2} ${yC} ${w / 2 + 8} ${yC + 6} L${w} ${h}" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="1"/>
    ${T.edge === 'airmail' ? `<g transform="translate(${w * 0.07} ${h * 0.68}) rotate(-7)"><rect width="118" height="30" fill="none" stroke="#2B3A63" stroke-width="1.2"/><text x="59" y="20" text-anchor="middle" font-family="Libre Caslon Text, serif" font-size="11" letter-spacing="3" fill="#2B3A63">PAR AVION</text></g>
` : ''}
    ${strip}</svg>`;
  // the flap
  const tri = `M0 0 L${w} 0 L${tip[0] + 14} ${fh - 10} Q${tip[0]} ${fh + 4} ${tip[0] - 14} ${fh - 10}Z`;
  let deco = '';
  const along = (fn, step) => { const L = Math.hypot(w / 2, fh), n = Math.floor(L / step); let out = '';
    for (const sd of [-1, 1]) for (let i = 1; i < n; i++) { const t = i / n, x = sd < 0 ? t * (w / 2) : w - t * (w / 2), y = t * fh; out += fn(x, y, sd, t); } return out; };
  const nx = fh / Math.hypot(w / 2, fh), ny = (w / 2) / Math.hypot(w / 2, fh); // inward normal (for the left edge: +x,-y)
  if (T.edge === 'eyelet') {
    // our own eyelet trim: a scalloped ivory border with punched holes, sitting on the flap's edge
    deco += along((x, y, sd) => `<circle cx="${x}" cy="${y}" r="8" fill="${v.edge}"/>`, 15);
    deco += `<path d="M0 0 L${tip[0]} ${fh} L${w} 0" fill="none" stroke="${v.edge}" stroke-width="22" stroke-linejoin="round"/>`;
    deco += along((x, y, sd) => { const ix = x + sd * -1 * nx * 0 + (sd < 0 ? nx : -nx) * 4, iy = y - ny * 4; return `<circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="2" fill="${v.flap}"/>`; }, 15);
    deco += along((x, y, sd) => `<circle cx="${x}" cy="${y}" r="1.1" fill="${v.flap}" opacity=".55"/>`, 15);
    deco += `<path d="M0 0 L${tip[0]} ${fh} L${w} 0" fill="none" stroke="${v.ink}" stroke-opacity=".25" stroke-width=".6" transform="translate(0 ${-14})"/>`;
  } else if (T.edge === 'foil') {
    for (const [o, sw] of [[16, 1.6], [22, 0.7]]) deco += `<path d="M${o * 1.3} 0 L${tip[0]} ${fh - o * 1.6} L${w - o * 1.3} 0" fill="none" stroke="url(#gold)" stroke-width="${sw}"/>`;
  } else if (T.edge === 'airmail') {
    deco += along((x, y, sd, t) => `<path d="M${x} ${y} l${(sd < 0 ? nx : -nx) * 12} ${-ny * 12}" stroke="${Math.round(t * 40) % 2 ? '#2B3A63' : '#B23A3A'}" stroke-width="9"/>`, 10);
  } else if (T.edge === 'lights') {
    deco += `<path d="M0 0 L${tip[0]} ${fh} L${w} 0" fill="none" stroke="${v.edge}" stroke-opacity=".7" stroke-width="1" transform="translate(0 -10)"/>`;
    for (const [y0, sag] of [[fh * 0.12, fh * 0.2], [fh * 0.3, fh * 0.16]]) {
      deco += `<path d="M-6 ${y0} Q${w / 2} ${y0 + sag * 2} ${w + 6} ${y0}" fill="none" stroke="#0D1220" stroke-width="1"/>`;
      for (let i = 1; i < 10; i++) { const t = i / 10, x = (1 - t) * (1 - t) * -6 + 2 * (1 - t) * t * (w / 2) + t * t * (w + 6), y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag * 2) + t * t * y0 + 4;
        deco += `<circle class="bulb" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="14" fill="url(#glow)"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.4" fill="#FFF1C8"/>`; }
    }
  }
  ff.innerHTML = `<svg viewBox="0 0 ${w} ${fh}" width="${w}" height="${fh}" style="overflow:visible;filter:drop-shadow(0 10px 12px rgba(0,0,0,.33))" aria-hidden="true">
    <defs><clipPath id="flc"><path d="${tri}"/></clipPath><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F3DD9E"/><stop offset=".5" stop-color="#B58C3E"/><stop offset="1" stop-color="#F0D58F"/></linearGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="#FFE3A3" stop-opacity=".9"/><stop offset=".3" stop-color="#FFD68A" stop-opacity=".3"/><stop offset="1" stop-color="#FFD68A" stop-opacity="0"/></radialGradient>
    <linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".1"/><stop offset=".6" stop-color="#fff" stop-opacity=".0"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></linearGradient></defs>
    <path d="${tri}" fill="${v.flap}"/><path d="${tri}" fill="url(#fl)"/>
    <g clip-path="${T.edge === 'eyelet' || T.edge === 'airmail' ? '' : 'url(#flc)'}">${deco}</g></svg>`;
  fb.style.clipPath = `path('${tri}')`;
  fb.style.background = liningCSS(T.lining);
}

/* ───────── page ───────── */
const coverEl = document.getElementById('cover');
const n1 = esc(W.name1), n2 = esc(W.name2);
const miniArt = key === 'riviera' ? `<div style="position:absolute;left:0;right:0;top:0;height:38%">${sunsetSVG(400, 230, false)}</div>` : '';
coverEl.innerHTML = `<div class="stage">
  <div class="env">
    <div class="back"></div>
    <div class="card z-card">${miniArt}<div class="grain"></div><div class="mini" ${key === 'riviera' ? 'style="padding-top:46%"' : ''}><div class="k">${esc(W.hosts).toUpperCase()}</div><div class="n">${n1} &amp; ${n2}</div><div class="d">${thanksMode ? 'Merci' : esc(W.dateBig)}</div></div></div>
    <div class="front z-front"></div>
    <div class="flap"><div class="ff" style="position:absolute;inset:0;backface-visibility:hidden"></div><div class="fb" style="position:absolute;inset:0;transform:rotateX(180deg);backface-visibility:hidden"></div></div>
  </div>
  <div class="cover-text"><div class="to">${thanksMode ? (guest ? `A thank-you for ${esc(guest)}` : 'A thank-you from') : guest ? `${t('A letter for')} ${esc(guest)}` : t('A love letter from')}</div><div class="names">${n1} <span class="amp">&amp;</span> ${n2}</div></div>
  <button class="seal" aria-label="${t('Open the invitation')}">${sealSVG(T.seal, W.initials)}</button>
  <div class="hint"><span>${isSealed ? '' : t('Tap the seal to open')}</span></div>
  <div class="grain"></div><div class="fibres"></div>
</div>`;
const stage = coverEl.querySelector('.stage');
const flap = stage.querySelector('.flap');
flap.style.transformStyle = 'preserve-3d';
drawEnvelope(stage);
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => drawEnvelope(stage), 120); });

const heroTop = {
  bordeaux: `<svg viewBox="-40 -40 80 70" width="120" height="105" style="color:var(--accent)" aria-hidden="true"><g transform="scale(1.4) rotate(-8)">${MOTIF.sprig('currentColor')}</g></svg>`,
  olive: garland('#7F8452', '#4E5530'),
  avion: '',
  riviera: '',
}[key];
const L = document.getElementById('letter');
// What to wear: the dress code drawn in the guests' colours (the same drawings as the printed card).
function attireHTML() {
  const AA = window.AttireArt, a = W.attire;
  if (!AA || !a || !AA.CODES[a.code]) return '';
  const code = AA.CODES[a.code];
  const ids = a.colours && a.colours.length ? a.colours : ['champagne', 'sage', 'dustyblue', 'navy'];
  const hex = ids.map(AA.colourOf);
  return `<section class="rv attire"><div class="kicker">What to wear</div><h2>${esc(code.en)}</h2><p class="attire-line">${esc(code.lineEn)}</p>
  <svg class="attire-people" viewBox="0 -8 440 308" role="img" aria-label="${esc(code.en)}: ${esc(code.lineEn)}"><defs>${AA.defs()}</defs>${AA.figures(a.code, hex, '#3A2A24')}</svg>
  ${a.colours && a.colours.length ? `<div class="attire-kicker">Our colours for you</div><ul class="attire-colours">${ids.map((id) => `<li><span style="background:${AA.colourOf(id)}"></span>${esc(AA.nameOf(id))}</li>`).join('')}</ul>` : ''}
  ${a.avoid ? `<p class="attire-avoid">Kindly avoid ${esc(a.avoid)}</p>` : ''}${a.note ? `<p class="attire-note">${esc(a.note)}</p>` : ''}</section>`;
}
const videoHTML = W.video ? `<section class="rv"><div class="kicker">A message from us</div><h2>${thanksMode ? 'Our film' : 'Press play'}</h2>${flourish}
  <div class="video">${W.video === 'demo' ? `<div class="video-demo"><span class="play"></span><span>Your video message plays here</span></div>`
    : `<iframe src="${esc(W.video)}" title="A video message from ${n1} and ${n2}" loading="lazy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`}</div></section>` : '';
const DEMO_SCENES = [() => manorSVG(), () => sunsetSVG(320, 240, true), () => monoSVG(), () => villaSVG(), () => garland('#7F8452', '#4E5530'), () => `<svg viewBox="-40 -40 80 70" aria-hidden="true"><g transform="scale(1.4)">${MOTIF.sprig('currentColor')}</g></svg>`];
const photoSrc = (i) => `/api/lettre/photo?id=${encodeURIComponent(orderId)}&n=${i}`;
const mapUrl = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(W.address);
if (thanksMode) {
  L.innerHTML = `
<section class="hero thanks-hero"><div class="inner"><div class="grain"></div><div class="frame"></div>
  ${key === 'avion' ? `<div style="position:absolute;top:30px;right:30px;transform:rotate(4deg)">${stampSVG()}</div><div style="height:70px"></div>` : heroTop || ''}
  <div class="kicker">With all our love</div>
  <div class="names merci">Merci</div>
  <div class="req">from ${n1} &amp; ${n2}</div>
  <div class="dl">We married on ${esc(W.dateLine)}<br>${esc(W.venue)}${W.town ? ', ' + esc(W.town) : ''}</div>
  <div class="scroll">Scroll<i></i></div></div></section>
${W.thanks.length ? `<section class="alt rv"><div class="kicker">A note for you</div><h2>Thank you</h2>${flourish}<div class="note">${W.thanks.map((p) => `<p>${esc(p)}</p>`).join('')}</div></section>` : ''}
${W.photos ? `<section class="rv"><div class="kicker">Our favourite moments</div><h2>The day</h2>${flourish}
  <div class="photos">${Array.from({ length: W.photos }, (_, i) => W.demoThanks
    ? `<figure class="ph demo" style="--r:${[-3, 2, -1.5, 3, -2.5, 1.5][i % 6]}deg"><div class="pic">${DEMO_SCENES[i % DEMO_SCENES.length]()}</div><figcaption>${['the vows', 'golden hour', 'our names', 'the terrace', 'the tables', 'the first dance'][i % 6]}</figcaption></figure>`
    : `<figure class="ph" style="--r:${[-3, 2, -1.5, 3, -2.5, 1.5][i % 6]}deg"><button class="pic" data-n="${i}" aria-label="Open photo ${i + 1}"><img src="${photoSrc(i)}" alt="Photo ${i + 1} from the wedding" loading="lazy"></button></figure>`).join('')}</div>
  ${W.gallery ? `<div class="btns"><a class="btn solid" href="${esc(W.gallery)}" target="_blank" rel="noopener">See all our photos</a></div>` : ''}</section>`
  : W.gallery ? `<section class="rv"><div class="kicker">Our favourite moments</div><h2>The photos</h2><div class="btns"><a class="btn solid" href="${esc(W.gallery)}" target="_blank" rel="noopener">See all our photos</a></div></section>` : ''}
${videoHTML}
<footer>${monoSVG()}<div class="wl">With love, ${n1} &amp; ${n2}</div><div class="by">Made by <a href="index.html">Lettres de Manam</a></div></footer>`;
} else {
L.innerHTML = `
<section class="hero">
  ${key === 'riviera' ? `<div style="height:42vh;min-height:250px;position:relative">${sunsetSVG(480, 330)}</div>` : ''}
  <div class="inner">
    <div class="grain"></div>${key === 'riviera' ? '' : '<div class="frame"></div>'}
    ${key === 'avion' ? `<div style="position:absolute;top:30px;right:30px;transform:rotate(4deg)">${stampSVG()}</div><div style="position:absolute;top:58px;right:76px;opacity:.9">${postmarkSVG()}</div><div style="height:70px"></div>` : heroTop}
    <div class="kicker">${esc(W.hosts)}</div>
    <div class="names">${n1}<span class="amp">&amp;</span>${n2}</div>
    <div class="req">${esc(W.request)}</div>
    <div class="date">${esc(W.dateBig)}</div>
    <div class="dl">${esc(W.dateLine)}${W.timeLine ? '<br>' + esc(W.timeLine) : ''}<br><br>${esc(W.venue)}<br>${esc(W.town)}</div>
    ${key === 'riviera' ? '' : `<div class="scroll">${t('Scroll')}<i></i></div>`}
  </div>
</section>
${W.guestNote ? `<section class="rv gnote"><div class="kicker">${t('A note for')} ${esc(guest || W.noteName || t('you'))}</div><p class="hand">${esc(W.guestNote)}</p><div class="sig">${n1} &amp; ${n2}</div></section>` : ''}
${videoHTML}
<section class="alt rv"><div class="kicker">${t('Counting down')}</div><h2>${t('Until we say oui')}</h2><div class="count" id="count"></div></section>
${W.programme.length ? `<section class="rv"><div class="kicker">${t('The day')}</div><h2>${t('Programme')}</h2>${flourish}
  <ol class="timeline">${W.programme.map(([ic, at, w, p]) => `<li><div class="ic">${icon(ic)}</div>${at ? `<div class="t">${esc(at)}</div>` : ''}<div class="w">${esc(w)}</div>${p ? `<div class="p">${esc(p)}</div>` : ''}</li>`).join('')}</ol></section>` : ''}
<section class="alt rv"><div class="kicker">${t('Where')}</div><h2>${esc(W.venue)}</h2>${key === 'riviera' ? villaSVG() : manorSVG()}
  <div class="addr">${esc(W.town)}</div>
  <div class="btns"><a class="btn" href="${mapUrl}" target="_blank" rel="noopener">${t('Open the map')}</a><a class="btn" href="#" id="ics">${t('Add to calendar')}</a></div></section>
${W.story.length ? `<section class="rv"><div class="kicker">${t('Our story')}</div><h2>${t('How it began')}</h2>${flourish}
  <div class="chapters">${W.story.map(([y, h, p], i) => `<div class="chapter rv">${y ? `<div class="y">${esc(y)}</div>` : ''}${h ? `<div class="h">${esc(h)}</div>` : ''}<p>${esc(p)}</p>${i < W.story.length - 1 ? `<svg viewBox="-30 -30 60 50" aria-hidden="true"><g transform="scale(.9)">${MOTIF[T.seal.motif === 'laurel' ? 'sprig' : T.seal.motif]('currentColor')}</g></svg>` : ''}</div>`).join('')}</div></section>` : ''}
${W.faq.length ? `<section class="alt rv"><div class="kicker">${t('Good to know')}</div><h2>${t('Details')}</h2>
  <div class="faq">${W.faq.map(([h, p]) => `<details><summary>${esc(h)}</summary><p>${esc(p)}</p></details>`).join('')}</div></section>` : ''}
${attireHTML()}
${W.wishes || (!orderId && !EX) ? `<section class="alt rv wishlib"><div class="kicker">The Wish Library</div><h2>Leave us a wish</h2><p class="body">A wish, a piece of advice, or a note for our first anniversary. Only we will read it.</p><div class="btns"><a class="btn" href="wishes.html?id=${esc(orderId || '')}${orderId ? '' : '&demo'}" target="_blank" rel="noopener">Write a wish</a></div></section>` : ''}
<section class="rv" id="rsvp"><div class="kicker">${W.replyBy ? t('Kindly reply by') + ' ' + esc(W.replyBy) : t('Kindly reply')}</div><h2>${t("Répondez s'il vous plaît")}</h2>
  <div class="rsvp-card"><div class="frame"></div><form id="rf" novalidate>
    <label for="rn">${t('Your name')}</label><input id="rn" name="name" autocomplete="name" value="${esc(guest)}">
    <label>${t('Will you join us?')}</label><div class="choice"><label><input type="radio" name="come" value="yes"><span>${t('Joyfully accepts')}</span></label><label><input type="radio" name="come" value="no"><span>${t('Regretfully declines')}</span></label></div>
    <label for="rg">${t('Number of guests')}</label><select id="rg" name="guests">${[1, 2, 3, 4, 5].map((x) => `<option>${x}</option>`).join('')}</select>
    <label for="rd">${t('Dietary wishes')}</label><input id="rd" name="diet" placeholder="${t('Vegetarian, allergies…')}">
    <label for="rs">${t('A song that will get you dancing')}</label><input id="rs" name="song">
    <label for="rm">${t('A note for us')}</label><textarea id="rm" name="note"></textarea>
    <button class="btn solid" type="submit">${t('Send my reply')}</button><div class="err" id="re" role="alert"></div>
    <p class="rsvp-note">${EX ? `Përgjigjen tuaj e shohin vetëm ${esc(W.name1)} &amp; ${esc(W.name2)} dhe ne që përgatitëm ftesën.` : `Only ${esc(W.name1)} &amp; ${esc(W.name2)} and their stationer can see your reply.`} <a href="privacy.html" target="_blank" rel="noopener">${t('Privacy')}</a></p>
  </form></div></section>
<footer>${monoSVG()}<div class="wl">${t('With love')}, ${n1} &amp; ${n2}</div><div class="by">${t('Made by')} <a href="index.html">Lettres de Manam</a></div></footer>`;
}
if (live && live.sealed) L.innerHTML = ''; // nothing inside until the day it opens

/* photos open full screen */
L.addEventListener('click', (e) => {
  const b = e.target.closest('.ph button.pic'); if (!b) return;
  const box = document.createElement('div'); box.className = 'lightbox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Photo');
  let n = Number(b.dataset.n);
  const show = () => { box.innerHTML = `<img src="${photoSrc(n)}" alt="Photo ${n + 1}"><button class="x" aria-label="Close">×</button>${W.photos > 1 ? '<button class="pv" aria-label="Previous">‹</button><button class="nx" aria-label="Next">›</button>' : ''}`; };
  show(); document.body.appendChild(box);
  box.addEventListener('click', (ev) => {
    if (ev.target.closest('.pv')) { n = (n + W.photos - 1) % W.photos; show(); }
    else if (ev.target.closest('.nx')) { n = (n + 1) % W.photos; show(); }
    else box.remove();
  });
});

/* countdown */
const target = new Date(W.when).getTime(), cEl = document.getElementById('count');
function tick() {
  if (!cEl) return;
  let s = Math.max(0, Math.floor((target - Date.now()) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60); s -= m * 60;
  cEl.innerHTML = [[d, 'Days'], [h, 'Hours'], [m, 'Minutes'], [s, 'Seconds']].map(([v, l]) => `<div><b>${String(v).padStart(2, '0')}</b><small>${t(l)}</small></div>`).join('');
}
tick(); setInterval(tick, 1000);

/* calendar file */
document.getElementById('ics')?.addEventListener('click', (e) => {
  e.preventDefault();
  const st = new Date(W.when), en = new Date(st.getTime() + 10 * 3600e3), f = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lettres de Manam//Invitation//EN', 'BEGIN:VEVENT', `UID:${f(st)}-${W.initials.join('')}@lettresdemanam`, `DTSTAMP:${f(new Date())}`,
    `DTSTART:${f(st)}`, `DTEND:${f(en)}`, `SUMMARY:${t('Wedding of')} ${W.name1} & ${W.name2}`, `LOCATION:${W.address}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = `${W.name1}-and-${W.name2}-wedding.ics`; a.click();
});

/* RSVP: a real invitation sends it to the couple; the demo keeps it in this browser */
const form = document.getElementById('rf');
form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const err = document.getElementById('re');
  if (!data.name.trim()) { err.textContent = t('Please write your name.'); return; }
  if (!data.come) { err.textContent = t('Please let us know if you can come.'); return; }
  if (orderId) {
    const btn = form.querySelector('button'); btn.disabled = true; btn.textContent = 'Sending…'; err.textContent = '';
    try {
      const r = await fetch('/api/lettre/rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: orderId, ...data }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Something went wrong.');
    } catch (x) { err.textContent = x.message + ' Please try again.'; btn.disabled = false; btn.textContent = 'Send my reply'; return; }
  } else if (!isPreview) { try { localStorage.setItem('lettre-rsvp-' + key, JSON.stringify({ ...data, at: new Date().toISOString() })); } catch {} }
  const yes = data.come === 'yes';
  form.parentElement.innerHTML = `<div class="frame"></div><div class="thanks"><div class="h">${t('Merci')}</div><p>${EX ? (yes ? `Mezi presim të festojmë me ju, ${esc(data.name.trim().split(' ')[0])}!` : `Do të na mungoni, ${esc(data.name.trim().split(' ')[0])}. Faleminderit që na njoftuat.`) : yes ? `We can't wait to celebrate with you, ${esc(data.name.trim().split(' ')[0])}.` : `You will be missed, ${esc(data.name.trim().split(' ')[0])}. Thank you for letting us know.`}</p>
    <div class="seal still" aria-hidden="true">${sealSVG(T.seal, W.initials)}</div></div>`;
});

/* open the envelope */
const seal = stage.querySelector('.seal');
let opened = false;
function open() {
  if (opened) return; opened = true;
  seal.classList.add('cracked'); stage.classList.add('s1');
  setTimeout(() => stage.classList.add('s2'), 250);
  setTimeout(() => flap.classList.add('open'), 1250);
  setTimeout(() => flap.classList.add('behind'), 1750);
  setTimeout(() => stage.classList.add('s3'), 2200);
  setTimeout(() => { stage.classList.add('s4'); document.body.classList.add('opened'); scrollTo(0, 0); }, 3650);
  setTimeout(() => { coverEl.remove(); }, 4700);
}
const hintEl = stage.querySelector('.hint span');
function sealedText() {
  let s = Math.max(0, Math.floor((sealedUntil - Date.now()) / 1000));
  if (!s) { location.reload(); return; }
  const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60); s -= m * 60;
  const od = new Date(sealedUntil);
  hintEl.innerHTML = `Opens on ${od.getDate()} ${MONTHS[od.getMonth()]}<br><b class="lockcount">${d ? d + ' days · ' : ''}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}</b>`;
}
function tryOpen() {
  if (!isSealed) return open();
  seal.classList.remove('locked'); void seal.offsetWidth; seal.classList.add('locked');
  stage.querySelector('.hint').classList.remove('nudge'); void stage.offsetWidth; stage.querySelector('.hint').classList.add('nudge');
}
if (isSealed) { stage.classList.add('sealed'); sealedText(); setInterval(sealedText, 1000); seal.setAttribute('aria-label', 'This letter is still sealed'); }
seal.addEventListener('click', tryOpen);
stage.querySelector('.env').addEventListener('click', tryOpen);
if (q.has('open') && !isSealed) { coverEl.remove(); document.body.classList.add('opened'); }

/* gentle reveal while scrolling */
const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: 0.12 });
document.querySelectorAll('.rv').forEach((el) => io.observe(el));
})();
