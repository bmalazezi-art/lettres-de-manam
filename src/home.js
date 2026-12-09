// Shows each suite's starting price on the home page.
(function () {
  const P = window.PRICES;
  if (!P) return;
  document.querySelectorAll('[data-price-letter]').forEach((el) => {
    const n = P.digital('l_bordeaux', 'lettre');
    if (n) el.textContent = `${P.money(P.afterSale(n))} · ALL YOUR GUESTS`;
  });
  document.querySelectorAll('[data-price-suite]').forEach((el) => {
    if (P.isCards(el.dataset.priceSuite)) {
      const c = P.cheapest(el.dataset.priceSuite);
      if (c) el.textContent = `FROM ${P.money(P.afterSale(c))} PER CARD`;
      return;
    }
    const full = P.fullSuite(el.dataset.priceSuite);
    if (!full) return;
    const best = P.tiers.length ? P.tiers[P.tiers.length - 1].percentOff : 0;
    const lowest = P.afterSale(full) * (1 - best / 100);
    if (P.sale) {
      el.innerHTML = `<s style="opacity:0.6">${P.money(full)}</s> ${P.money(P.afterSale(full))} PER SUITE`;
    } else {
      el.textContent = `FROM ${P.money(lowest)} PER SUITE`;
    }
  });
})();
