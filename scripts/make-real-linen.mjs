// Makes src/real-linen.jpg: a light, neutral woven-linen texture lit from the top left.
// The photographed suites tint it with their own colour (background-blend-mode: multiply).
//   node scripts/make-real-linen.mjs
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const W = 1000, H = 1500;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>
<filter id="l" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="1.5 0.08" numOctaves="2" seed="2" result="a"/>
<feTurbulence type="fractalNoise" baseFrequency="0.08 1.5" numOctaves="2" seed="8" result="b"/>
<feComposite in="a" in2="b" operator="arithmetic" k1="0" k2="0.5" k3="0.5" k4="0" result="w"/>
<feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="4" result="slub"/>
<feComposite in="w" in2="slub" operator="arithmetic" k1="0" k2="0.8" k3="0.35" k4="0" result="hm"/>
<feDiffuseLighting in="hm" surfaceScale="1.8" diffuseConstant="1" lighting-color="#fff" result="lit"><feDistantLight azimuth="225" elevation="52"/></feDiffuseLighting>
<feComponentTransfer><feFuncR type="linear" slope="0.4" intercept="0.66"/><feFuncG type="linear" slope="0.4" intercept="0.66"/><feFuncB type="linear" slope="0.4" intercept="0.66"/></feComponentTransfer>
</filter></defs><rect width="${W}" height="${H}" fill="#fff" filter="url(#l)"/></svg>`;
const b = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: W, height: H });
await p.setContent(`<body style="margin:0">${svg}</body>`);
await p.screenshot({ path: join(root, 'src', 'real-linen.jpg'), type: 'jpeg', quality: 82 });
await b.close();
console.log('Made src/real-linen.jpg');
