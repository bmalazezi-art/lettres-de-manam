// Checks that a customer wrote everything their cards need. Apart from render.mjs, so that taking an order needs no Chrome.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { liveTemplate, loadCatalog } from '../build.mjs';

// Says which fields a customer must still fill in (empty text: none), so that no sample text of the design is printed ("at two o'clock").
export function missingWords(root, order) {
  const W = loadCatalog();
  const suite = W.DESIGNS[order.suiteId];
  if (!suite) return '';
  const ctx = { window: {} };
  vm.createContext(ctx);
  for (const f of ['attire-art.js', 'guests.js', 'qr.js', 'preview.js']) vm.runInContext(readFileSync(join(root, 'src', f), 'utf8'), ctx);
  const need = new Set();
  for (const piece of order.pieceIds || []) {
    const design = suite.pieces[piece];
    if (design) for (const f of ctx.window.Preview.asks(design, liveTemplate(design, W.designProps(order.suiteId, order.colourId, piece)).template, order)) need.add(f);
  }
  return need.size ? ctx.window.Preview.askText([...need]) : '';
}
