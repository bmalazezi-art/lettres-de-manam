// Shared price maths for the home page and the suite pages.
(function () {
  const shop = window.SHOP || {};
  const cur = shop.currency || '€';
  const sale = shop.sale && shop.sale.active && (!shop.sale.endsOn || new Date() <= new Date(shop.sale.endsOn + 'T23:59:59')) ? shop.sale : null;
  const tiers = (shop.volumeDiscounts || []).slice().sort((a, b) => a.from - b.from);

  window.PRICES = {
    sale,
    tiers,
    minQty: shop.minimumInvitations || 25,
    money: (n) => cur + n.toFixed(2).replace(/\.00$/, ''),
    pieces: (suite) => (shop.prices && shop.prices[suite]) || {},
    digital: (piece, suite) => ((shop.digitalOverrides || {})[suite] || {})[piece] || (shop.digitalPrices || {})[piece] || 0,
    hasDigital: (piece) => Boolean((shop.digitalPrices || {})[piece]),
    // Digital total for a list of pieces, with the set discount when enough are chosen.
    digitalTotal(ids, suite) {
      const sum = ids.reduce((s, id) => s + this.digital(id, suite), 0);
      const set = shop.digitalSet;
      const setOff = set && ids.length >= set.from ? set.percentOff : 0;
      return { regular: sum, setOff, total: this.afterSale(sum) * (1 - setOff / 100) };
    },
    digitalSet: shop.digitalSet || null,
    shipping: shop.shipping || { price: 0, countries: [] },
    shipsTo: (country) => ((shop.shipping && shop.shipping.countries) || []).includes(country),
    // Pieces counted per guest (one welcome card on every chair) instead of per invitation.
    perGuest: (piece) => piece === 'welcome',
    fullSuite(suite) {
      const p = Object.entries(this.pieces(suite)).filter(([id]) => id !== 'welcome').map(([, x]) => x);
      return p.length && p.every((x) => x > 0) ? p.reduce((s, x) => s + x, 0) : 0;
    },
    afterSale: (n) => (sale ? n * (1 - sale.percentOff / 100) : n),
    tierFor(qty) {
      let t = null;
      for (const x of tiers) if (qty >= x.from) t = x;
      return t;
    },
    nextTier(qty) {
      return tiers.find((x) => qty < x.from) || null;
    },
    saleEnds() {
      if (!sale || !sale.endsOn) return '';
      return new Date(sale.endsOn).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
    }
  };
})();
