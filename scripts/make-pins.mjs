// Makes a tall image of each suite (2:3, like a Pinterest pin) in src/pins/.
// These are used for "Save to Pinterest", for link previews on WhatsApp/Instagram/Facebook,
// and you can upload them to Pinterest and Instagram yourself.
// Run again after changing a design:  npm run pins
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
import { renderDesign } from '../build.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'src', 'pins');
mkdirSync(out, { recursive: true });

// The photo-style picture for each suite, and its size.
const PINS = {
  manam: ['Manam-I-Arch', 600, 900],
  champagne: ['Champ-Flatlay', 1000, 1500], ivoire: ['Ivoire-Flatlay', 1000, 1500], kensington: ['Ken-Flatlay', 1000, 1500],
  ashcombe: ['Suite-Flatlay', 1000, 1500], belle: ['Paris-Nouveau', 540, 760], rose: ['Pin-BelleRose', 600, 900],
  opera: ['C3-Opera', 600, 900], signature: ['C3-Signature', 600, 900], roseantique: ['C3-RoseAntique', 600, 900], sage: ['C3-Sage', 600, 900], jardin: ['Fae-JardinDesFees', 600, 900], foret: ['Fae-ForetEnchantee', 600, 900], lys: ['Fae-LysLavande', 600, 900],
  savedate: ['STD-Champagne', 500, 700],
  riviera: ['Mer-RivieraSoir', 600, 900], cotedazur: ['Mer-CoteAzur', 600, 900], lumieres: ['Mer-Lumieres', 600, 900], voile: ['Mer-VoileBlanche', 600, 900]
};
const FONTS = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=Italiana&family=Monsieur+La+Doulaise&family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&family=Parisienne&family=Pinyon+Script&family=Bodoni+Moda:ital,wght@0,400;0,500;1,400&display=swap';

const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  // ONLY=savedate npm run pins  makes just that one.
  for (const [suite, [design, w, h]] of Object.entries(PINS).filter(([id]) => !process.env.ONLY || process.env.ONLY.split(',').includes(id))) {
    const body = renderDesign(design, {});
    // Fit the picture into a 2:3 frame, 1000 × 1500 pixels.
    const frameW = 1000, frameH = 1500;
    const scale = Math.max(frameW / w, frameH / h);
    await page.setViewport({ width: frameW, height: frameH, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}">
<style>html,body{margin:0;width:${frameW}px;height:${frameH}px;overflow:hidden;background:#EFE7DA}
#m{width:${w}px;height:${h}px;transform-origin:0 0;transform:translate(${(frameW - w * scale) / 2}px,${(frameH - h * scale) / 2}px) scale(${scale})}</style>
</head><body><div id="m">${body}</div></body></html>`, { waitUntil: 'networkidle0', timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(out, `${suite}.jpg`), type: 'jpeg', quality: 88 });
    console.log('made', suite);
  }
} finally {
  await browser.close();
}
