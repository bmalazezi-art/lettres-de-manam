// Builds the website into dist/.
// Pages live in src/*.html. Wherever a page has <art name="Design-Name" scale="0.3"></art>,
// the matching design from designs/Design-Name.dc.html is drawn in at that size.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, existsSync, cpSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const designsDir = join(root, 'designs');
const srcDir = join(root, 'src');
const distDir = join(root, 'dist');

const escapeHtml = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const decode = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

function loadDesign(name) {
  const file = join(designsDir, name + '.dc.html');
  if (!existsSync(file)) throw new Error(`Design not found: ${name} (looked for ${file})`);
  const text = readFileSync(file, 'utf8');
  const body = (text.match(/<x-dc>([\s\S]*?)<\/x-dc>/) || [, ''])[1].replace(/<helmet>[\s\S]*?<\/helmet>/, '');
  const propsAttr = text.match(/data-props='([^']*)'/);
  const props = propsAttr ? JSON.parse(decode(propsAttr[1])) : {};
  const defaults = {};
  for (const [k, v] of Object.entries(props)) if (v && typeof v === 'object' && 'default' in v) defaults[k] = v.default;
  const size = props.$preview || { width: 500, height: 700 };
  return { body, defaults, width: size.width, height: size.height };
}

const parseAttrs = (s) => {
  const out = {};
  for (const m of s.matchAll(/([\w-]+)\s*=\s*"([^"]*)"|([\w-]+)\s*=\s*'([^']*)'/g)) {
    const key = m[1] ?? m[3];
    out[key] = m[2] ?? m[4];
  }
  return out;
};
const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

export function renderDesign(name, props, counter = { next: 1 }) {
  const d = loadDesign(name);
  const vals = { ...d.defaults, ...props };
  let html = d.body.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => escapeHtml(vals[k] ?? ''));
  // Give this copy's SVG ids a unique suffix so two copies on one page don't clash.
  const n = counter.next++;
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  html = html.replace(/\bid="([^"]+)"/g, (_, id) => `id="${id}-${n}"`);
  html = html.replace(/url\(#([^)]+)\)/g, (m, id) => (ids.has(id) ? `url(#${id}-${n})` : m));
  html = html.replace(/href="#([^"]+)"/g, (m, id) => (ids.has(id) ? `href="#${id}-${n}"` : m));
  // Draw nested designs.
  html = html.replace(/<dc-import\s+([^>]*)><\/dc-import>/g, (_, attrStr) => {
    const attrs = parseAttrs(attrStr);
    const child = attrs.name;
    const childProps = {};
    for (const [k, v] of Object.entries(attrs)) if (k !== 'name' && !k.startsWith('hint-')) childProps[camel(k)] = v;
    return renderDesign(child, childProps, counter);
  });
  return html;
}

function renderArt(attrStr, counter) {
  const a = parseAttrs(attrStr);
  const d = loadDesign(a.name);
  const scale = parseFloat(a.scale || '1');
  const props = a.props ? JSON.parse(a.props) : {};
  const w = Math.round(d.width * scale);
  const h = Math.round(d.height * scale);
  const extra = [a.class ? `class="art ${a.class}"` : 'class="art"', a.style ? `style="width:${w}px;height:${h}px;${a.style}"` : `style="width:${w}px;height:${h}px"`];
  for (const [k, v] of Object.entries(a)) if (k.startsWith('data-') || k === 'aria-label') extra.push(`${k}="${v}"`);
  const inner = renderDesign(a.name, props, counter);
  return `<div ${extra.join(' ')}><div class="art-inner" style="width:${d.width}px;height:${d.height}px;transform:scale(${scale})">${inner}</div></div>`;
}

// <art-live name="Design" scale="0.6" data-...></art-live> draws the design like <art>, and also ships
// its fill-in template so the page can redraw it in the browser with the customer's own words.
// A design's fill-in template (holes left open), its default words, and its size.
export function liveTemplate(name, props = {}, counter = { next: 1 }) {
  return liveTemplate_(name, props, counter);
}
function liveTemplate_(name, props, counter) {
  const d = loadDesign(name);
  const n = counter.next++;
  const ids = new Set([...d.body.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const template = d.body
    .replace(/\bid="([^"]+)"/g, (_, id) => `id="${id}-${n}"`)
    .replace(/url\(#([^)]+)\)/g, (m, id) => (ids.has(id) ? `url(#${id}-${n})` : m))
    .replace(/href="#([^"]+)"/g, (m, id) => (ids.has(id) ? `href="#${id}-${n}"` : m));
  // Nested designs (like a doily under the invitation) become part of the template. Their own text
  // fields stay open, so the live preview fills them with the customer's words too.
  const vals = { ...d.defaults, ...props };
  const liveDefaults = { ...vals };
  const liveTemplate = template.replace(/<dc-import\s+([^>]*)><\/dc-import>/g, (_, attrStr) => {
    const raw = parseAttrs(attrStr);
    const child = loadDesign(raw.name);
    const given = {};
    for (const [k, v] of Object.entries(raw)) if (k !== 'name' && !k.startsWith('hint-')) given[camel(k)] = v;
    const m = counter.next++;
    const childIds = new Set([...child.body.matchAll(/\bid="([^"]+)"/g)].map((x) => x[1]));
    for (const [k, v] of Object.entries(child.defaults)) if (!(k in given) && !(k in liveDefaults)) liveDefaults[k] = v;
    return child.body
      .replace(/\{\{\s*([\w.]+)\s*\}\}/g, (hole, k) => (k in given ? given[k] : hole))
      .replace(/\bid="([^"]+)"/g, (_, id) => `id="${id}-${m}"`)
      .replace(/url\(#([^)]+)\)/g, (u, id) => (childIds.has(id) ? `url(#${id}-${m})` : u))
      .replace(/href="#([^"]+)"/g, (u, id) => (childIds.has(id) ? `href="#${id}-${m}"` : u));
  });
  return { template: liveTemplate, defaults: liveDefaults, width: d.width, height: d.height };
}

function renderLive(attrStr, counter) {
  const a = parseAttrs(attrStr);
  const d = loadDesign(a.name);
  const scale = parseFloat(a.scale || '1');
  const props = a.props ? JSON.parse(a.props) : {};
  const { template: liveTemplate, defaults: liveDefaults } = liveTemplate_(a.name, props, counter);
  const w = Math.round(d.width * scale);
  const h = Math.round(d.height * scale);
  const extra = [];
  for (const [k, v] of Object.entries(a)) if (k.startsWith('data-')) extra.push(`${k}="${v}"`);
  if (a.style) extra.push(`style="width:${w}px;height:${h}px;${a.style}"`); else extra.push(`style="width:${w}px;height:${h}px"`);
  const first = renderDesign(a.name, props, counter);
  return `<div class="art live" data-live="${a.name}" data-scale="${scale}" ${extra.join(' ')}>` +
    `<div class="art-inner" style="width:${d.width}px;height:${d.height}px;transform:scale(${scale})">${first}</div>` +
    `<template>${liveTemplate}</template>` +
    `<script type="application/json">${JSON.stringify(liveDefaults).replace(/</g, '\\u003c')}</script></div>`;
}

// The shop's catalogue, read the same way the browser reads it.
export function loadCatalog() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  for (const f of ['shop-config.js', 'catalog.js']) vm.runInContext(readFileSync(join(srcDir, f), 'utf8'), ctx, { filename: f });
  return ctx.window;
}

// <live-previews></live-previews>: one live preview for every piece of every suite.
const SHARED = ['attire', 'menu', 'place', 'tablenumbers', 'seating', 'envelope', 'note', 'notehand', 'wishcards', 'wishsign', 'wishdividers'];
function renderAllLive(counter) {
  const W = loadCatalog();
  let out = '';
  for (const [suite, s] of Object.entries(W.DESIGNS)) {
    const firstColour = Object.keys(s.colours)[0];
    for (const [piece, design] of Object.entries(s.pieces)) {
      // Pieces drawn the same way for every suite (dress code, wedding-day pieces, notes, Wish Library) get one preview, used by all.
      if (SHARED.includes(piece)) { if (piece === 'notehand' || out.includes(`data-piece="${piece}"`)) continue; }
      const d = loadDesign(design);
      const scale = Math.min(360 / d.width, 440 / d.height).toFixed(3);
      const props = JSON.stringify(W.designProps(suite, firstColour, piece));
      out += renderLive(`name="${design}" scale="${scale}" data-suite="${SHARED.includes(piece) ? 'any' : suite}" data-piece="${piece}" props='${props}'`, counter) + '\n';
    }
  }
  return out;
}

// Link previews (WhatsApp, Instagram, Facebook, Pinterest), Google basics and Pinterest's website check.
// Web addresses are written as __SITE__; the server fills in the real address when it sends the page
// (SITE_URL from .env, or the address the visitor used), so previews work on any domain.
const PAGE_META = {
  'index.html': ['Wedding invitations inspired by Paris & London. Twenty-seven suites to personalise: see your names live, then order them printed or as digital files.', 'pins/champagne.jpg'],
  'digital-letters.html': ['Digital wedding invitations that open on the phone: a wax seal to break, a countdown, map, story and RSVP, or a wedding newspaper. One link for all your guests.', 'lettre-cover.jpg'],
  'save-the-dates.html': ['Save the date cards inspired by Paris & London. Personalise yours and see it live, printed or as digital files.', 'pins/savedate.jpg'],
  'quiz.html': ['Not sure which wedding invitation suits you? Answer a few questions and find your suite.', 'pins/champagne.jpg'],
  'palette.html': ['Choose your wedding colours and see which invitation suites match your palette.', 'pins/champagne.jpg'],
  'order.html': ['Personalise your wedding invitations: write your names, date and venue and watch your suite change live before you order.', 'pins/champagne.jpg'],
  'shipping.html': ['Shipping times and costs for Lettres de Manam wedding invitations.', 'pins/champagne.jpg'],
  'privacy.html': ['How Lettres de Manam looks after your personal details.', 'pins/champagne.jpg'],
  'terms.html': ['Terms of sale for Lettres de Manam: ordering, proofs, payment, delivery, changes and refunds.', 'pins/champagne.jpg'],
  'wedding-invitation-wording.html': ['Wedding invitation wording made easy: classic, modern, hosted by parents, French and bilingual examples, plus how to word the details and RSVP cards.', 'pins/ivoire.jpg'],
  'wedding-planning-timeline.html': ['When to send save the dates and wedding invitations: a month-by-month stationery timeline, from twelve months before to the thank-you cards.', 'pins/valmont.jpg'],
};
// Pages only meant for the people who have the link.
const PRIVATE_PAGES = new Set(['lettre.html', 'lettre-replies.html', 'wishes.html', 'thank-you.html']);
export const publicPages = (files) => files.filter((f) => f.endsWith('.html') && !PRIVATE_PAGES.has(f));
const attr = (v) => String(v).replace(/&(?!amp;|#)/g, '&amp;').replace(/"/g, '&quot;');
function addMeta(html, file, W) {
  const title = (html.match(/<title>([^<]*)<\/title>/) || [, 'Lettres de Manam'])[1];
  const pin = (html.match(/data-suite="([\w-]+)"/) || [])[1];
  const suiteId = file.startsWith('suite-') ? Object.keys(W.CATALOG || {}).find((id) => W.CATALOG[id].page === file) : null;
  const suite = suiteId && W.CATALOG[suiteId];
  let [desc, image] = PAGE_META[file] || ['Wedding invitations inspired by Paris & London. Personalise yours and see it live, printed or as digital files.', 'pins/champagne.jpg'];
  if (suite) {
    const colours = Object.values(suite.colours || {});
    desc = `${suite.name} wedding invitation suite${colours.length ? ' in ' + colours.join(', ').replace(/, ([^,]*)$/, ' or $1') : ''}. Personalise your names, date and venue, see it change live, then order it printed or as digital files.`;
  }
  if (pin && existsSync(join(srcDir, 'pins', pin + '.jpg'))) image = `pins/${pin}.jpg`;
  const url = `__SITE__/${file === 'index.html' ? '' : file}`;
  const tags = [
    `<link rel="icon" href="favicon.svg" type="image/svg+xml">`,
    `<link rel="icon" href="favicon-48.png" type="image/png" sizes="48x48">`,
    `<link rel="apple-touch-icon" href="apple-touch-icon.png">`,
    `<meta name="theme-color" content="#F4EEE4">`,
  ];
  if (PRIVATE_PAGES.has(file)) {
    if (!/name="robots"/.test(html)) tags.push('<meta name="robots" content="noindex">');
  } else {
    tags.push(
      /<meta name="description"/.test(html) ? '' : `<meta name="description" content="${attr(desc)}">`,
      `<link rel="canonical" href="${url}">`,
      `<meta property="og:type" content="${suite ? 'product' : 'website'}">`,
      `<meta property="og:site_name" content="Lettres de Manam">`,
      `<meta property="og:title" content="${title}">`,
      `<meta property="og:description" content="${attr(desc)}">`,
      `<meta property="og:image" content="__SITE__/${image}">`,
      `<meta property="og:url" content="${url}">`,
      `<meta name="twitter:card" content="summary_large_image">`);
    const shop = W.SHOP || {}, social = shop.social || {};
    if (file === 'index.html') {
      const same = [social.instagram && `https://www.instagram.com/${social.instagram}`, social.pinterest && `https://www.pinterest.com/${social.pinterest}`, social.tiktok && `https://www.tiktok.com/@${social.tiktok}`].filter(Boolean);
      tags.push(`<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Organization', name: 'Lettres de Manam', url: '__SITE__/', logo: '__SITE__/icon-512.png', email: shop.contactEmail, sameAs: same })}</script>`);
      if (social.pinterestVerify) tags.push(`<meta name="p:domain_verify" content="${attr(social.pinterestVerify)}">`);
    }
    if (suite) {
      const price = ((shop.prices || {})[pin] || {}).invitation || ((shop.prices || {})[suiteId] || {}).invitation;
      const product = { '@context': 'https://schema.org', '@type': 'Product', name: `${suite.name} wedding invitation suite`, description: desc, image: `__SITE__/${image}`, brand: { '@type': 'Brand', name: 'Lettres de Manam' } };
      if (price) product.offers = { '@type': 'AggregateOffer', priceCurrency: 'EUR', lowPrice: price.toFixed(2), offerCount: Object.keys(suite.pieces || {}).length || 1, availability: 'https://schema.org/InStock', url };
      tags.push(`<script type="application/ld+json">${JSON.stringify(product)}</script>`);
    }
  }
  return html.replace('</head>', tags.filter(Boolean).join('\n') + '\n</head>');
}

// The footer, the same on every page: <site-footer></site-footer> in src/*.html becomes this (its look is under .foot in src/styles.css).
// The accounts and the email address come from src/shop-config.js; an empty account shows no icon.
const ICONS = { // 24 × 24
  instagram: '<rect x="2" y="2" width="20" height="20" rx="5.6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.7" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.6" cy="6.4" r="1.35"/>',
  pinterest: '<path d="M12.017 0C5.396 0 .029 5.367.029 11.987c0 5.079 3.158 9.417 7.618 11.162-.105-.949-.199-2.403.041-3.439.219-.937 1.406-5.957 1.406-5.957s-.359-.72-.359-1.781c0-1.663.967-2.911 2.168-2.911 1.024 0 1.518.769 1.518 1.688 0 1.029-.653 2.567-.992 3.992-.285 1.193.6 2.165 1.775 2.165 2.128 0 3.768-2.245 3.768-5.487 0-2.861-2.063-4.869-5.008-4.869-3.41 0-5.409 2.562-5.409 5.199 0 1.033.394 2.143.889 2.741.099.12.112.225.085.345-.09.375-.293 1.199-.334 1.363-.053.225-.172.271-.401.165-1.495-.69-2.433-2.878-2.433-4.646 0-3.776 2.748-7.252 7.92-7.252 4.158 0 7.392 2.967 7.392 6.923 0 4.135-2.607 7.462-6.233 7.462-1.214 0-2.354-.629-2.758-1.379l-.749 2.848c-.269 1.045-1.004 2.352-1.498 3.146 1.123.345 2.306.535 3.55.535 6.607 0 11.985-5.365 11.985-11.987C23.97 5.39 18.592.026 11.985.026z"/>',
  tiktok: '<path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>'
};
function renderFooter(shop = {}) {
  const user = (v) => encodeURIComponent(String(v || '').replace(/^@/, '').trim());
  const s = shop.social || {};
  const social = [
    ['Instagram', 'instagram', user(s.instagram), 'https://www.instagram.com/'],
    ['Pinterest', 'pinterest', user(s.pinterest), 'https://www.pinterest.com/'],
    ['TikTok', 'tiktok', user(s.tiktok), 'https://www.tiktok.com/@']
  ].filter(([, , name]) => name).map(([label, icon, name, url]) =>
    `<li><a href="${url}${name}" target="_blank" rel="noopener" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">${ICONS[icon]}</svg></a></li>`).join('');
  const email = shop.contactEmail ? attr(shop.contactEmail) : '';
  const list = (title, links) => `<nav aria-label="${title}"><h2>${title}</h2><ul>${links.map(([href, text]) => `<li><a href="${href}">${text}</a></li>`).join('')}</ul></nav>`;
  return `<footer class="foot" id="contact">
<div class="wrap foot-top">
<div class="foot-brand"><a class="foot-name" href="./">LETTRES DE MANAM</a><p>Wedding stationery inspired by Paris &amp; London</p>${email ? `<a class="foot-mail" href="mailto:${email}">${email}</a>` : ''}${social ? `<ul class="foot-social">${social}</ul>` : ''}</div>
${list('Shop', [['./#collections', 'Collections'], ['order.html', 'Design yours'], ['digital-letters.html', 'Digital letters'], ['save-the-dates.html', 'Save the dates'], ['./#bespoke', 'Bespoke']])}
${list('Good to know', [['shipping.html', 'Shipping'], ['wedding-invitation-wording.html', 'Wording guide'], ['wedding-planning-timeline.html', 'Planning timeline'], ['quiz.html', 'Find your suite']])}
</div>
<div class="wrap foot-end"><span>© ${new Date().getFullYear()} Lettres de Manam</span><ul><li><a href="privacy.html">Privacy</a></li><li><a href="terms.html">Terms</a></li></ul></div>
</footer>`;
}

// Browsers keep our .css and .js files for a day. The ?v= part changes when the file changes, so after an
// update visitors get the new file at once and never a new page with an old look.
function withVersions(html) {
  return html.replace(/((?:src|href)=")([\w-]+\.(?:css|js))"/g, (all, start, file) => {
    const from = join(srcDir, file);
    return existsSync(from) ? `${start}${file}?v=${createHash('sha256').update(readFileSync(from)).digest('hex').slice(0, 10)}"` : all;
  });
}

export function build() {
  mkdirSync(distDir, { recursive: true });
  const pages = [];
  const W = loadCatalog();
  for (const f of readdirSync(srcDir)) {
    const from = join(srcDir, f);
    if (f.endsWith('.html')) {
      const counter = { next: 1 };
      const html = readFileSync(from, 'utf8')
        .replace(/<live-previews><\/live-previews>/g, () => renderAllLive(counter))
        .replace(/<art-live\s+([^>]*)><\/art-live>/g, (_, attrs) => renderLive(attrs, counter))
        .replace(/<art\s+([^>]*)><\/art>/g, (_, attrs) => renderArt(attrs, counter))
        .replace('<site-footer></site-footer>', () => renderFooter(W.SHOP));
      writeFileSync(join(distDir, f), withVersions(addMeta(html, f, W)));
      pages.push(f);
    } else if (statSync(from).isDirectory()) {
      cpSync(from, join(distDir, f), { recursive: true });
    } else {
      copyFileSync(from, join(distDir, f));
    }
  }
  return pages;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pages = build();
  console.log('Built:', pages.join(', '));
}
