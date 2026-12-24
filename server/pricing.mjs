// Works out an order's price on the server with the same rules the website shows,
// so a customer can't change the amount they pay by editing the page.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

export function loadShop(srcDir) {
  const ctx = { window: {}, Date, Math, Object, Number, String, JSON };
  vm.createContext(ctx);
  for (const f of ['shop-config.js', 'catalog.js', 'prices.js', 'guests.js']) {
    vm.runInContext(readFileSync(join(srcDir, f), 'utf8'), ctx, { filename: f });
  }
  return { shop: ctx.window.SHOP, catalog: ctx.window.CATALOG, prices: ctx.window.PRICES, guestsLib: ctx.window.Guests };
}

// Returns { amountCents, currency, total } or throws if the order doesn't make sense.
// promoOff: the percent of a welcome code already checked by the server (0 if none). Shipping is never discounted.
export function priceOrder(srcDir, order, promoOff = 0) {
  const { suiteId, pieceIds, quantity, guests, format, country } = order;
  const { shop, catalog, prices: P, guestsLib: G } = loadShop(srcDir);
  const suite = catalog[suiteId];
  if (!suite) throw new Error('Unknown suite');
  const pieces = new Set(Array.isArray(pieceIds) ? pieceIds : []);
  if (!pieces.size) throw new Error('Choose at least one piece');
  for (const id of pieces) if (!suite.pieces[id]) throw new Error('Unknown piece ' + id);
  if (format === 'digital') {
    for (const id of pieces) if (!P.hasDigital(id)) throw new Error(suite.pieces[id] + ' is only available printed');
    const total = Math.round(P.digitalTotal([...pieces], suiteId).total * (1 - promoOff / 100) * 100) / 100;
    return { amountCents: Math.round(total * 100), currency: currencyCode(shop.currency), total, quantity: 1, pieces: [...pieces], format: 'digital', promoOff };
  }
  const qty = Math.max(P.minQty, Math.floor(Number(quantity) || 0));
  if (qty > 2000) throw new Error('Quantity too large for an online order');
  const list = P.pieces(suiteId);
  // Suite pieces are per invitation (with volume savings); welcome cards are per guest.
  const suiteIds = [...pieces].filter((id) => !P.perGuest(id));
  const welcomeIds = [...pieces].filter((id) => P.perGuest(id));
  for (const id of pieces) if (!(list[id] > 0)) throw new Error(suite.pieces[id] + ' has no price yet');
  const regular = suiteIds.reduce((s, id) => s + list[id], 0);
  const tier = suiteIds.length ? P.tierFor(qty) : null;
  const each = P.afterSale(regular) * (1 - (tier ? tier.percentOff : 0) / 100);
  const byGuest = welcomeIds.some((id) => P.unit(id) === 'guests');
  const guestCount = byGuest ? Math.floor(Number(guests) || 0) : 0;
  if (byGuest && (guestCount < 10 || guestCount > 3000)) throw new Error('Please give between 10 and 3000 guests');
  const counts = { ...G.counts(order), guests: guestCount };
  const extras = P.extras(welcomeIds, suiteId, counts, suite.pieces);
  if (extras.missing.length) throw new Error(extras.missing[0]);
  if (!P.shipsTo(country)) throw new Error('We do not ship to ' + (country || 'that country') + ' yet');
  const shippingCost = P.shippingFor(country);
  const total = Math.round((((suiteIds.length ? each * qty : 0) + extras.total) * (1 - promoOff / 100) + shippingCost) * 100) / 100;
  return { promoOff, amountCents: Math.round(total * 100), currency: currencyCode(shop.currency), total, quantity: suiteIds.length ? qty : 0, guests: guestCount || undefined, counts, extraLines: extras.lines, pieces: [...pieces], shippingCost };
}

const currencyCode = (symbol) => ({ '€': 'EUR', '£': 'GBP', '$': 'USD', CHF: 'CHF' }[symbol] || 'EUR');
