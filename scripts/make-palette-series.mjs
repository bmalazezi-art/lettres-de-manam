// "Wedding colour palettes": a carousel for Instagram, TikTok (photo mode) and Pinterest. 1080 × 1350 each.
// Drawn by src/palette-art.js, the same drawing as the Palette Studio on the website.
//   node scripts/make-palette-series.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'social-kit', 'instagram-posts', 'palette-series');
mkdirSync(out, { recursive: true });
export const SERIES = [
  { colours: ['sage', 'olive', 'champagne', 'gold'], maids: 4, men: 4, groomSuit: 'ivory', title: 'Wedding Colour Palettes', sub: 'SAVE YOUR FAVOURITE · PART ONE' },
  { colours: ['sage', 'olive', 'champagne', 'gold'], maids: 3, men: 3, groomSuit: 'ivory' },
  { colours: ['navy', 'dustyblue', 'champagne', 'ivory'], maids: 3, men: 3, groomSuit: 'navy' },
  { colours: ['bordeaux', 'champagne', 'ivory', 'taupe'], maids: 3, men: 3, groomSuit: 'charcoal' },
  { colours: ['dustyblue', 'taupe', 'champagne'], maids: 3, men: 3, groomSuit: 'sand' },
  { colours: ['olive', 'terracotta', 'butter', 'champagne'], maids: 3, men: 3, groomSuit: 'sand' },
  { colours: ['emerald', 'gold', 'champagne'], maids: 3, men: 3, groomSuit: 'charcoal' },
  { colours: ['lavender', 'sage', 'ivory'], maids: 3, men: 3, groomSuit: 'ivory' },
  { colours: ['champagne', 'taupe', 'ivory', 'gold'], maids: 3, men: 3, groomSuit: 'sand' },
  { colours: ['bordeaux', 'sage', 'champagne'], maids: 2, men: 2, groomSuit: 'charcoal', title: 'And yours?', sub: 'TRY YOUR COLOURS IN OUR PALETTE STUDIO' }
];
const src = (f) => readFileSync(join(root, 'src', f), 'utf8');
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setContent(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Pinyon+Script&family=Cormorant+Garamond:ital,wght@1,500&family=Cormorant+SC:wght@600&display=swap"><canvas></canvas><script>${src('attire-art.js')}</script><script>${src('palette-art.js')}</script>`, { waitUntil: 'networkidle0' });
for (const [i, o] of SERIES.entries()) {
  const data = await page.evaluate(async (o) => (await window.PaletteArt.draw(document.querySelector('canvas'), o)).toDataURL('image/jpeg', 0.93), o);
  writeFileSync(join(out, `palette-${String(i + 1).padStart(2, '0')}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
}
await browser.close();
console.log(`Made ${SERIES.length} slides in social-kit/instagram-posts/palette-series/`);
