// Turns an approved order into files: a print-ready PDF and a phone image (PNG) for each piece.
// It draws the design with the same preview code the customer saw, so the files match what they approved.
import { readFileSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';
import puppeteer from 'puppeteer';
import vm from 'node:vm';
import { liveTemplate, loadCatalog, renderDesign } from '../build.mjs';

// Where the card sits inside designs that are photographed scenes (x, y, width, height).
// Everything else is printed edge to edge.
const CARD_AREA = {
  'Fae-JardinDesFees': [60, 100, 480, 700],
  'Fae-ForetEnchantee': [60, 100, 480, 700],
  'Fae-LysLavande': [60, 100, 480, 700],
  'Mer-RivieraSoir': [60, 100, 480, 700],
  'Mer-CoteAzur': [60, 100, 480, 700],
  'Mer-Lumieres': [60, 100, 480, 700],
  'Mer-VoileBlanche': [60, 100, 480, 700],
  'Manam-I-Arch': [98, 108, 404, 644],
  'Paris-Nouveau': [40, 50, 460, 660],
  'Pin-BelleRose': [78, 88, 444, 664],
  'C3-Opera': [70, 110, 400, 600],
  'C3-Signature': [100, 90, 400, 600],
  'C3-RoseAntique': [110, 90, 400, 580],
  'C3-Sage': [124, 128, 352, 600]
};
// Printed width of each piece, in inches. Height follows the design's proportions.
const PRINT_WIDTH_IN = { invitation: 5, details: 4.25, rsvp: 4.25, doily: 3.75, vellum: 5.4, welcome: 5, attire: 5, menu: 4, place: 3.5, tablenumbers: 5, seating: 16, envelope: 7.25, note: 5, notehand: 5, wishcards: 5, wishsign: 8, portrait: 8, wishdividers: 5, std_arch: 5, std_avion: 7, std_gold: 7, std_riviera: 7, std_lumieres: 5 };
const PHONE_WIDTH_PX = 1080;

// Pieces printed once per guest, table or envelope: how many pages each needs.
function copiesOf(root, piece, order) {
  const ctx = { window: {} };
  vm.runInNewContext(readFileSync(join(root, 'src', 'guests.js'), 'utf8'), ctx);
  const G = ctx.window.Guests;
  if (piece === 'place') return G.list(order.guestList).length;
  if (piece === 'tablenumbers') return G.tableNames(order).length;
  if (piece === 'envelope') return G.addresses(order.addresses).length;
  if (piece === 'note') return G.notes(order.noteList).length;
  if (piece === 'wishcards') return 4; // one page for each prompt
  if (piece === 'wishdividers') return 6; // one page for each divider
  return 1;
}

const FONTS = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=EB+Garamond:ital,wght@0,400;0,500;1,400&family=Italiana&family=Monsieur+La+Doulaise&family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&family=Parisienne&family=Pinyon+Script&family=Bodoni+Moda:ital,wght@0,400;0,500;1,400&family=Cormorant+SC:wght@500&display=swap';

// Chrome for the print page. It may only fetch the fonts: nothing a customer typed can make it open anything else.
async function openBrowser() {
  // Every other address simply does not exist for this Chrome (this keeps its font cache working).
  const only = 'MAP * ~NOTFOUND' + (process.env.LM_TEST_NO_FONTS ? '' : ', EXCLUDE fonts.googleapis.com, EXCLUDE fonts.gstatic.com'); // the test plays "no internet"
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', `--host-resolver-rules=${only}`], timeout: 60e3, protocolTimeout: 180e3,
    // When the server is stopped it first finishes the job it is on (server.mjs), so Chrome must not be closed under it.
    handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  return browser;
}

// Fills the page and waits until it has loaded. Not "until the network is quiet" (networkidle0): when the fonts
// come out of Chrome's own cache there is no network at all, and Chrome then never says that it became quiet.
const fill = (page, html) => page.setContent(html, { waitUntil: 'load', timeout: 60e3 });

// Before anything is saved: every font (for exactly the letters on the card) and every picture must really be
// there. Without this check a moment without internet would quietly print the names in a plain system font.
async function checkArt(page, what) {
  const bad = await page.evaluate(async () => {
    const name = (f) => f.split(',')[0].trim().replace(/^["']|["']$/g, '');
    const missing = new Set();
    const used = new Map(); // font, weight and style -> the letters it must have
    for (const el of document.querySelectorAll('body *')) {
      if (/^(SCRIPT|STYLE|TEMPLATE)$/i.test(el.tagName)) continue;
      const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
      if (!text) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const fam = name(cs.fontFamily);
      if (/^(serif|sans-serif|cursive|monospace|system-ui)$/i.test(fam)) continue;
      const key = `${cs.fontStyle} ${cs.fontWeight} 16px "${fam}"`;
      if (!used.has(key)) used.set(key, { fam, letters: new Set() });
      for (const c of text + text.toUpperCase()) used.get(key).letters.add(c);
    }
    await Promise.all([...used].map(async ([font, { fam, letters }]) => {
      const known = [...document.fonts].some((f) => name(f.family) === fam);
      try { await document.fonts.load(font, [...letters].join('')); } catch { missing.add('font ' + fam); }
      if (!known) missing.add('font ' + fam);
    }));
    await document.fonts.ready;
    for (const f of document.fonts) if (f.status === 'error') missing.add('font ' + name(f.family));
    const links = [...document.querySelectorAll('img')].map((i) => i.currentSrc || i.src).concat([...document.querySelectorAll('image')].map((i) => i.getAttribute('href') || i.getAttribute('xlink:href')));
    for (const src of new Set(links.filter(Boolean))) {
      const i = new Image(); i.src = src;
      try { await i.decode(); } catch { missing.add('picture ' + src.slice(0, 60)); }
    }
    return [...missing];
  });
  if (bad.length) throw new Error(`${what}: could not load ${bad.join(', ')}`);
}

// Reads the finished PDF back: the right number of pages, the right size, and the fonts inside the file.
export function checkPdf(file, { widthIn, heightIn, pages }) {
  const raw = readFileSync(file).toString('latin1');
  const where = basename(file);
  if (!raw.startsWith('%PDF-') || !/%%EOF\s*$/.test(raw)) throw new Error(`${where}: the PDF is not complete`);
  const count = (raw.match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
  if (count !== pages) throw new Error(`${where}: ${count} pages instead of ${pages}`);
  const boxes = [...raw.matchAll(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g)];
  if (!boxes.length) throw new Error(`${where}: the page size cannot be read`);
  for (const b of boxes) {
    const w = (b[3] - b[1]) / 72, h = (b[4] - b[2]) / 72;
    if (Math.abs(w - widthIn) > 0.02 || Math.abs(h - heightIn) > 0.02) throw new Error(`${where}: ${w.toFixed(2)} x ${h.toFixed(2)} in instead of ${widthIn} x ${heightIn.toFixed(2)} in`);
  }
  const fonts = (raw.match(/\/Type\s*\/FontDescriptor/g) || []).length;
  // Chrome puts a font in as a font file, or (some script fonts) as drawn outlines, called Type 3. Both print the same.
  const inside = (raw.match(/\/FontFile[23]?\b/g) || []).length + (raw.match(/\/Subtype\s*\/Type3\b/g) || []).length;
  if (inside < fonts) throw new Error(`${where}: a font is not inside the PDF`);
  return { pages: count, widthIn, heightIn, fonts: inside, bytes: statSync(file).size };
}

function pageHtml(root, design, props) {
  const t = liveTemplate(design, props);
  // Pictures inside a design (Le Salon's flowers) go in as data, since the print page has no address of its own.
  t.template = t.template.replace(/href="(salon-flowers-[\w-]+\.webp)"/g, (m, f) => `href="data:image/webp;base64,${readFileSync(join(root, 'src', f)).toString('base64')}"`);
  const previewJs = ['attire-art.js', 'guests.js', 'qr.js', 'preview.js'].map((f) => readFileSync(join(root, 'src', f), 'utf8')).join('\n');
  return {
    width: t.width,
    height: t.height,
    html: `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}">
<style>html,body{margin:0;padding:0;background:transparent}body.print .decor{display:none!important}body.print .fx{filter:none!important}body.print .fxclip{clip-path:none!important}body.print .vface{background:none!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}#frame{position:relative;overflow:hidden}#mover{transform-origin:0 0}</style>
</head><body><div id="frame"><div id="mover"><div class="art live" data-live="${design}"><div class="art-inner" style="width:${t.width}px;height:${t.height}px"></div>
<template>${t.template}</template><script type="application/json">${JSON.stringify(t.defaults).replace(/</g, '\\u003c')}</script></div></div></div>
<script>${previewJs}</script></body></html>`
  };
}

// The couple's first names, like "Élise & Henri".
export function coupleNames(order) {
  const first = (n) => String(n || '').trim().split(/\s+/)[0];
  return [first(order.name1), first(order.name2)].filter(Boolean).join(' & ');
}

// The "Merci" thank-you card for the box: front and back, 6 x 4 inches, with the couple's names on the back.
export async function renderThankYou(root, order, outDir) {
  const card = loadCatalog().SHOP.thankYouCard || {};
  const back = { message: card.message, signature: card.signature, footer: card.footer };
  for (const k of Object.keys(back)) if (!back[k]) delete back[k];
  const couple = coupleNames(order);
  back.couple = couple || 'Bride & Groom';
  mkdirSync(outDir, { recursive: true });
  const files = [];
  const browser = await openBrowser();
  try {
    for (const [side, design, props] of [['front', 'Merci-Front', {}], ['back', 'Merci-Back', back]]) {
      const page = await browser.newPage();
      await page.setViewport({ width: 600, height: 400, deviceScaleFactor: 1 });
      // 6 x 4 inches is 576 x 384 at 96 px per inch.
      await fill(page, `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}">
<style>html,body{margin:0;padding:0;width:576px;height:384px;overflow:hidden;background:#5A1E29}#m{zoom:0.96;width:600px;height:400px}</style></head>
<body><div id="m">${renderDesign(design, props)}</div></body></html>`);
      await checkArt(page, 'Merci card');
      const file = join(outDir, `Merci-card-${side}.pdf`);
      await page.pdf({ path: file, width: '6in', height: '4in', printBackground: true, timeout: 120e3, pageRanges: '1', margin: { top: 0, right: 0, bottom: 0, left: 0 } });
      checkPdf(file, { widthIn: 6, heightIn: 4, pages: 1 });
      files.push({ piece: 'merci', kind: 'print', path: file });
      await page.close();
    }
  } finally {
    await browser.close();
  }
  return files;
}

// The invitation must carry both of the couple's names, not the sample ones.
async function checkNames(page, order) {
  const flat = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const text = flat(await page.evaluate(() => document.querySelector('.art-inner').textContent));
  for (const n of [order.name1, order.name2]) {
    const first = flat(String(n || '').trim().split(/\s+/)[0]);
    if (first && !text.includes(first)) throw new Error('The invitation does not show the name "' + String(n).slice(0, 40) + '"');
  }
}

const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '');

// Renders the chosen pieces of an order. `formats` can include 'pdf' and 'png'.
export async function renderOrder(root, order, outDir, formats = ['pdf', 'png']) {
  if (order.photoFile) {
    const file = join(root, 'orders', order.photoFile);
    const ext = order.photoFile.split('.').pop();
    order = { ...order, photo: `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,` + readFileSync(file).toString('base64') };
  }
  const W = loadCatalog();
  const suite = W.DESIGNS[order.suiteId];
  if (!suite) throw new Error('Unknown suite ' + order.suiteId);
  mkdirSync(outDir, { recursive: true });
  const pieces = (order.pieceIds || []).filter((p) => suite.pieces[p]);
  const files = [];
  const browser = await openBrowser();
  try {
    for (const piece of pieces) {
      // A new tab for every piece, so nothing of one card can stay behind in the next.
      const page = await browser.newPage();
      const design = suite.pieces[piece];
      const props = W.designProps(order.suiteId, order.colourId, piece);
      // Handwritten notes: the printed card carries only the frame and monogram; the words are written by hand.
      const form = piece === 'notehand' ? { ...order, _blank: true } : order;
      const { width, height, html } = pageHtml(root, design, props);
      await page.setViewport({ width, height, deviceScaleFactor: 1 });
      await fill(page, html);
      await page.evaluate((form, colours) => { window.Preview.draw(document.querySelector('.live'), form, colours); }, form, props);
      await checkArt(page, piece);
      if (piece === 'invitation') await checkNames(page, order);
      const [x, y, w, h] = CARD_AREA[design] || [0, 0, width, height];
      const label = (W.CATALOG[order.suiteId].pieces[piece] || piece).replace(/\s*\(.*?\)/g, '').replace(/&/g, 'and');
      const base = `${slug(W.CATALOG[order.suiteId].name)}-${slug(label)}`;

      if (formats.includes('pdf')) {
        const inches = PRINT_WIDTH_IN[piece] || 5;
        const s = (inches * 96) / w;
        await page.evaluate((x, y, w, h, s) => {
          document.body.classList.add('print');
          const f = document.getElementById('frame'); f.style.width = w * s + 'px'; f.style.height = h * s + 'px';
          document.getElementById('mover').style.transform = `translate(${-x * s}px, ${-y * s}px) scale(${s})`;
        }, x, y, w, h, s);
        const file = join(outDir, `${base}-print.pdf`);
        // One page per guest, table or envelope: copies of the card, each drawn with its own name.
        const copies = Math.min(1000, copiesOf(root, piece, order));
        if (copies > 1) {
          await page.evaluate((n, form, colours) => {
            const f0 = document.getElementById('frame');
            f0.style.breakAfter = 'page';
            for (let i = 1; i < n; i++) {
              const c = f0.cloneNode(true);
              c.removeAttribute('id');
              c.classList.add('copy');
              c.querySelector('#mover').removeAttribute('id');
              document.body.appendChild(c);
              window.Preview.draw(c.querySelector('.live'), { ...form, _i: i }, colours);
            }
          }, copies, form, props);
          await checkArt(page, piece); // the other guests' names can need letters the first one did not
        }
        const tall = Number(((inches * h) / w).toFixed(3));
        await page.pdf({ path: file, width: `${inches}in`, height: `${tall}in`, printBackground: true, timeout: 120e3, ...(copies > 1 ? {} : { pageRanges: '1' }), margin: { top: 0, right: 0, bottom: 0, left: 0 } });
        checkPdf(file, { widthIn: inches, heightIn: tall, pages: Math.max(1, copies) });
        if (copies > 1) await page.evaluate(() => document.querySelectorAll('.copy').forEach((c) => c.remove()));
        files.push({ piece, kind: 'print', path: file });
      }
      if (formats.includes('png')) {
        // Phone version: photographed scenes are shown whole, plain cards on their own.
        const area = CARD_AREA[design] ? [0, 0, width, height] : [x, y, w, h];
        await page.evaluate((a) => {
          document.body.classList.remove('print');
          const f = document.getElementById('frame'); f.style.width = a[2] + 'px'; f.style.height = a[3] + 'px';
          document.getElementById('mover').style.transform = `translate(${-a[0]}px, ${-a[1]}px)`;
        }, area);
        await page.setViewport({ width: area[2], height: area[3], deviceScaleFactor: PHONE_WIDTH_PX / area[2] });
        const file = join(outDir, `${base}-phone.png`);
        await page.screenshot({ path: file, clip: { x: 0, y: 0, width: area[2], height: area[3] }, omitBackground: piece === 'doily' });
        files.push({ piece, kind: 'phone', path: file });
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
  // For handwritten notes: the list to write from, one card per line.
  if (pieces.includes('notehand')) {
    const ctx = { window: {} };
    vm.runInNewContext(readFileSync(join(root, 'src', 'guests.js'), 'utf8'), ctx);
    const list = ctx.window.Guests.notes(order.noteList);
    const names = [order.name1, order.name2].filter(Boolean).join(' & ');
    const text = [`Handwritten notes for ${names || order.id}: ${list.length} cards`, `Signed: With love, ${names}`, '',
      ...list.map((g, i) => `${String(i + 1).padStart(3)}. Dear ${g.name},\n     ${g.text || order.noteMessage || ''}`)].join('\n');
    const file = join(outDir, 'Handwritten-notes-to-write.txt');
    writeFileSync(file, text);
    files.push({ piece: 'notehand', kind: 'list', path: file });
  }
  return files;
}
