// Builds the website into dist/.
// Pages live in src/*.html. Wherever a page has <art name="Design-Name" scale="0.3"></art>,
// the matching design from designs/Design-Name.dc.html is drawn in at that size.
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

// Link previews (WhatsApp, Instagram, Facebook, Pinterest) and Pinterest's website check.
function siteUrl() {
  const f = join(root, '.env');
  if (!existsSync(f)) return '';
  const m = readFileSync(f, 'utf8').match(/^\s*SITE_URL\s*=\s*(.*?)\s*$/m);
  return m ? m[1].replace(/^["']|["']$/g, '').replace(/\/$/, '') : '';
}
function addMeta(html, file, W) {
  const site = siteUrl();
  const abs = (p) => (site ? `${site}/${p}` : p);
  const title = (html.match(/<title>([^<]*)<\/title>/) || [, 'Maison Vellum'])[1];
  const suite = (html.match(/data-suite="([\w-]+)"/) || [])[1];
  const image = W.DESIGNS && W.DESIGNS[suite] ? `pins/${suite}.jpg` : 'pins/champagne.jpg';
  const desc = 'Wedding invitations inspired by Paris & London. Personalise yours and see it live, printed or as digital files.';
  const tags = [
    `<meta name="description" content="${desc}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="Maison Vellum">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${desc}">`,
    `<meta property="og:image" content="${abs(image)}">`,
    site ? `<meta property="og:url" content="${site}/${file === 'index.html' ? '' : file}">` : '',
    `<meta name="twitter:card" content="summary_large_image">`
  ];
  const verify = W.SHOP && W.SHOP.social && W.SHOP.social.pinterestVerify;
  if (verify && file === 'index.html') tags.push(`<meta name="p:domain_verify" content="${verify}">`);
  return html.replace('</head>', tags.filter(Boolean).join('\n') + '\n</head>');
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
        .replace(/<art\s+([^>]*)><\/art>/g, (_, attrs) => renderArt(attrs, counter));
      writeFileSync(join(distDir, f), addMeta(html, f, W));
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
