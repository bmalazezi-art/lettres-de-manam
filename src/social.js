// Social links (Pinterest, TikTok, Instagram), the contact email, and "Save to Pinterest" on suite pages.
(function () {
  const shop = window.SHOP || {};
  const s = shop.social || {};
  const clean = (v) => (v || '').replace(/^@/, '').trim();
  const accounts = [
    ['Instagram', clean(s.instagram), (u) => `https://www.instagram.com/${encodeURIComponent(u)}/`],
    ['Pinterest', clean(s.pinterest), (u) => `https://www.pinterest.com/${encodeURIComponent(u)}/`],
    ['TikTok', clean(s.tiktok), (u) => `https://www.tiktok.com/@${encodeURIComponent(u)}`]
  ].filter(([, user]) => user);

  // Links wherever the page has a [data-social] spot.
  document.querySelectorAll('[data-social]').forEach((el) => {
    const caps = Boolean(el.dataset.socialStyle);
    const links = accounts.map(([name, user, url]) => `<a href="${url(user)}" target="_blank" rel="noopener">${caps ? name.toUpperCase() : name + ' @' + user}</a>`);
    if (links.length) el.innerHTML = links.join(caps ? ' &nbsp;·&nbsp; ' : '<br>');
  });

  // The contact email wherever the page has a [data-email] spot.
  if (shop.contactEmail) {
    document.querySelectorAll('[data-email]').forEach((el) => {
      el.innerHTML = `<a href="mailto:${shop.contactEmail}">${shop.contactEmail}</a>`;
    });
  }

  // "Save to Pinterest" and follow buttons under the pictures on suite pages.
  const page = document.querySelector('[data-suite]');
  const gallery = document.querySelector('.gallery');
  if (page && gallery && !document.querySelector('.share-row')) {
    const suite = page.dataset.suite;
    const title = (document.querySelector('.info h1') || {}).textContent || 'Lettres de Manam';
    const image = new URL(`pins/${suite}.jpg`, location.href).href;
    const pinUrl = `https://www.pinterest.com/pin/create/button/?url=${encodeURIComponent(location.href.split('#')[0])}&media=${encodeURIComponent(image)}&description=${encodeURIComponent(title + ' wedding invitation suite · Lettres de Manam')}`;
    const tiktok = accounts.find(([n]) => n === 'TikTok');
    const insta = accounts.find(([n]) => n === 'Instagram');
    const row = document.createElement('div');
    row.className = 'share-row';
    row.innerHTML = `<a class="share-btn" href="${pinUrl}" target="_blank" rel="noopener">SAVE TO PINTEREST</a>` +
      (insta ? `<a class="share-btn" href="${insta[2](insta[1])}" target="_blank" rel="noopener">SEE IT ON INSTAGRAM</a>` : '') +
      (tiktok ? `<a class="share-btn" href="${tiktok[2](tiktok[1])}" target="_blank" rel="noopener">WATCH ON TIKTOK</a>` : '');
    gallery.appendChild(row);
  }
})();
