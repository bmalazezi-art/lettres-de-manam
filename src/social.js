// Instagram and Pinterest links, and "Save to Pinterest" buttons on suite pages.
(function () {
  const s = (window.SHOP && window.SHOP.social) || {};
  const ig = (s.instagram || '').replace(/^@/, '');
  const pin = (s.pinterest || '').replace(/^@/, '');

  // Links wherever the page has a [data-social] spot.
  document.querySelectorAll('[data-social]').forEach((el) => {
    const links = [];
    if (ig) links.push(`<a href="https://www.instagram.com/${encodeURIComponent(ig)}/" target="_blank" rel="noopener">Instagram${el.dataset.socialStyle ? '' : ' @' + ig}</a>`);
    if (pin) links.push(`<a href="https://www.pinterest.com/${encodeURIComponent(pin)}/" target="_blank" rel="noopener">Pinterest${el.dataset.socialStyle ? '' : ' @' + pin}</a>`);
    if (links.length) el.innerHTML = links.join(el.dataset.socialStyle ? ' &amp; ' : '<br>');
    else if (!el.dataset.socialStyle) el.textContent = '[Instagram & Pinterest coming soon]';
  });

  // "Save to Pinterest" under the pictures on suite pages.
  const page = document.querySelector('[data-suite]');
  const gallery = document.querySelector('.gallery');
  if (page && gallery && !document.querySelector('.share-row')) {
    const suite = page.dataset.suite;
    const title = (document.querySelector('.info h1') || {}).textContent || 'Lettres de Manam';
    const image = new URL(`pins/${suite}.jpg`, location.href).href;
    const pinUrl = `https://www.pinterest.com/pin/create/button/?url=${encodeURIComponent(location.href.split('#')[0])}&media=${encodeURIComponent(image)}&description=${encodeURIComponent(title + ' wedding invitation suite · Lettres de Manam')}`;
    const row = document.createElement('div');
    row.className = 'share-row';
    row.innerHTML = `<a class="share-btn" href="${pinUrl}" target="_blank" rel="noopener">SAVE TO PINTEREST</a>` +
      (ig ? `<a class="share-btn" href="https://www.instagram.com/${encodeURIComponent(ig)}/" target="_blank" rel="noopener">SEE IT ON INSTAGRAM</a>` : '');
    gallery.appendChild(row);
  }
})();
