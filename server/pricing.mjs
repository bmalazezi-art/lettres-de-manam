// Works out an order's price on the server with the same rules the website shows,
// so a customer can't change the amount they pay by editing the page.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

export function loadShop(srcDir) {
  const ctx = { window: {}, Date, Math, Object, Number, String, JSON };
  vm.createContext(ctx);
  for (const f of ['shop-config.js', 'catalog.js', 'prices.js']) {
    vm.runInContext(readFileSync(join(srcDir, f), 'utf8'), ctx, { filename: f });
  }
  return { shop: ctx.window.SHOP, catalog: ctx.window.CATALOG, prices: ctx.window.PRICES };
}

// Returns { amountCents, currency, total } or throws if the order doesn't make sense.
export function priceOrder(srcDir, { suiteId, pieceIds, quantity, format, country }) {
  const { shop, catalog, prices: P } = loadShop(srcDir);
  const suite = catalog[suiteId];
  if (!suite) throw new Error('Unknown suite');
  const pieces = new Set(Array.isArray(pieceIds) ? pieceIds : []);
  if (!pieces.size) throw new Error('Choose at least one piece');
  for (const id of pieces) if (!suite.pieces[id]) throw new Error('Unknown piece ' + id);
  if (format === 'digital') {
    for (const id of pieces) if (!P.hasDigital(id)) throw new Error(suite.pieces[id] + ' is only available printed');
    const total = Math.round(P.digitalTotal([...pieces], suiteId).total * 100) / 100;
    return { amountCents: Math.round(total * 100), currency: currencyCode(shop.currency), total, quantity: 1, pieces: [...pieces], format: 'digital' };
  }
  const qty = Math.max(P.minQty, Math.floor(Number(quantity) || 0));
  if (qty > 2000) throw new Error('Quantity too large for an online order');
  const list = P.pieces(suiteId);
  const regular = [...pieces].reduce((s, id) => s + (list[id] || 0), 0);
  if (!regular) throw new Error('This suite has no prices yet');
  const tier = P.tierFor(qty);
  const each = P.afterSale(regular) * (1 - (tier ? tier.percentOff : 0) / 100);
  if (!P.shipsTo(country)) throw new Error('We do not ship to ' + (country || 'that country') + ' yet');
  const shippingCost = Number(P.shipping.price) || 0;
  const total = Math.round((each * qty + shippingCost) * 100) / 100;
  return { amountCents: Math.round(total * 100), currency: currencyCode(shop.currency), total, quantity: qty, pieces: [...pieces], shippingCost };
}

const currencyCode = (symbol) => ({ '€': 'EUR', '£': 'GBP', '$': 'USD', CHF: 'CHF' }[symbol] || 'EUR');
