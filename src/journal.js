// The Wedding Post / La Gazette du Mariage: a wedding newspaper that opens on the phone.
// lettre.js hands over to this when the design is post, postbordeaux or gazette. Same link, same RSVP, same replies page.
window.Journal = (() => {
  'use strict';
  const DESIGNS = { post: 'The Wedding Post', postbordeaux: 'The Wedding Post', gazette: 'La Gazette du Mariage' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const DAYS_FR = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // the demo couple in French, for the French edition on our website
  const DEMO_FR = {
    hosts: 'Avec leurs familles',
    programme: [['', '16:00', 'La cérémonie', 'dans les jardins du château'], ['', '17:30', 'Champagne', 'sur la terrasse sud'], ['', '19:30', 'Dîner', 'à l’orangerie'], ['', '22:00', 'On danse', 'jusqu’au bout de la nuit']],
    story: [['2019', 'Le premier bonjour', 'Un parapluie prêté un mardi pluvieux, et un café qui a duré quatre heures.'], ['2022', 'La maison', 'Deux noms sur une boîte aux lettres, un chat très têtu et beaucoup trop de livres.'], ['2026', 'La question', 'Un matin tranquille, un petit écrin, et la réponse la plus facile de nos vies.']],
    faq: [['Tenue', 'Tenue de soirée souhaitée. Nous laissons le blanc à la mariée.'], ['Où dormir', 'Des chambres sont réservées dans deux hôtels proches. Donnez nos noms en réservant.'], ['Enfants', 'Nous aimons vos petits, mais ce sera une soirée entre grands.']],
    menu: [['Pour commencer', 'Burrata, tomates anciennes & basilic'], ['Le plat', 'Agneau au romarin & gratin dauphinois'], ['Pour finir', 'Le gâteau des mariés, et encore un peu de champagne']],
    ads: [['Recherche', 'Âmes courageuses pour la chanson d’après la première danse.'], ['Perdu', 'Un parapluie, rue de Seine, 2019. N’est plus nécessaire.'], ['Avis', 'Le chat n’est pas invité. Le chat est au courant.'], ['À louer', 'Oncle Marc, ouvreur de piste. Références sur demande.']],
    quiz: ['Qui a dit « je t’aime » en premier ?', 'Qui cuisine le mieux ?', 'Qui pleurera le premier à la cérémonie ?'],
    deck: 'Sept ans, un parapluie emprunté et beaucoup trop de livres plus tard, ils se disent oui au Château de Valmont.'
  };
  const DEMO_EN = {
    menu: [['To begin', 'Burrata, heirloom tomatoes & basil'], ['The main', 'Lamb with rosemary & gratin dauphinois'], ['To finish', 'The wedding cake, and a little more champagne']],
    ads: [['Wanted', 'Brave souls for the first song after the first dance.'], ['Lost', 'One umbrella, Rue de Seine, 2019. No longer needed.'], ['Notice', 'The cat was not invited. The cat is aware.'], ['For hire', 'Uncle Marc, dance floor opener. References on request.']],
    quiz: ['Who said “I love you” first?', 'Who is the better cook?', 'Who will cry first at the ceremony?'],
    deck: 'After seven years, one borrowed umbrella and far too many books, the couple will say yes at Château de Valmont.'
  };
  // ready-made for real orders, when the couple writes none of their own
  const STOCK = {
    en: { ads: [['Wanted', 'Brave souls for the first song after the first dance.'], ['Notice', 'Phones down during the vows, please. Hearts up.'], ['Found', 'The one. No longer available.'], ['For hire', 'Dance floor openers. Apply at the bar.']], quiz: ['Who said “I love you” first?', 'Who is the better cook?', 'Who will cry first at the ceremony?'] },
    fr: { ads: [['Recherche', 'Âmes courageuses pour la chanson d’après la première danse.'], ['Avis', 'Téléphones rangés pendant les vœux, s’il vous plaît.'], ['Trouvé', 'La bonne personne. N’est plus disponible.'], ['À louer', 'Ouvreurs de piste. Se présenter au bar.']], quiz: ['Qui a dit « je t’aime » en premier ?', 'Qui cuisine le mieux ?', 'Qui pleurera le premier à la cérémonie ?'] }
  };

  function manor() {
    return `<svg viewBox="0 0 340 200" aria-hidden="true"><defs>
      <pattern id="jh1" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="3" stroke="currentColor" stroke-width=".7"/></pattern>
      <pattern id="jh2" width="2.2" height="2.2" patternUnits="userSpaceOnUse"><line x1="0" y1="0" x2="2.2" y2="0" stroke="currentColor" stroke-width=".55"/></pattern>
      <pattern id="jh3" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)"><line x1="0" y1="0" x2="0" y2="4" stroke="currentColor" stroke-width=".45"/></pattern></defs>
      <g fill="none" stroke="currentColor" stroke-width=".9">
      <rect x="0" y="150" width="340" height="50" fill="url(#jh3)" stroke="none" opacity=".55"/><path d="M0 150H340"/>
      <path d="M38 150V78H78V150" fill="url(#jh2)" fill-opacity=".35"/><path d="M262 150V78H302V150" fill="url(#jh2)" fill-opacity=".35"/>
      <path d="M34 78L58 40L82 78Z" fill="url(#jh1)"/><path d="M258 78L282 40L306 78Z" fill="url(#jh1)"/>
      <path d="M58 40V30M282 40V30"/><circle cx="58" cy="28" r="2"/><circle cx="282" cy="28" r="2"/>
      <path d="M78 150V88H262V150"/><path d="M72 88L104 58H236L268 88Z" fill="url(#jh1)"/>
      <path d="M150 58L170 36L190 58" fill="url(#jh1)"/><circle cx="170" cy="48" r="5"/><path d="M78 96H262M78 124H262" stroke-width=".5"/>
      <g stroke-width=".8"><path d="M92 102h12v18H92zM118 102h12v18h-12zM144 102h12v18h-12zM184 102h12v18h-12zM210 102h12v18h-12zM236 102h12v18h-12z" fill="url(#jh2)"/>
      <path d="M92 130h12v18H92zM118 130h12v18h-12zM210 130h12v18h-12zM236 130h12v18h-12z" fill="url(#jh2)"/>
      <path d="M50 92h16v18H50zM274 92h16v18h-16zM50 120h16v18H50zM274 120h16v18h-16z" fill="url(#jh2)"/>
      <path d="M120 66h10v12h-10zM210 66h10v12h-10zM164 62h12v14h-12z"/></g>
      <path d="M156 150v-22a14 14 0 0 1 28 0v22" fill="url(#jh1)"/><path d="M146 150h48M140 156h60M134 162h72"/>
      <path d="M8 150c-6-14 2-30 12-34 2-12 18-14 22-2 10 2 12 18 4 26 2 6-2 10-8 10" fill="url(#jh3)"/>
      <path d="M332 150c6-14-2-30-12-34-2-12-18-14-22-2-10 2-12 18-4 26-2 6 2 10 8 10" fill="url(#jh3)"/>
      <path d="M110 176c40-6 80-6 120 0" stroke-width=".6"/><path d="M0 190c60-8 120-10 170-8s120 4 170 10" stroke-width=".5"/></g></svg>`;
  }
  function rolled(title, dateCaps, town, gothic) {
    return `<svg viewBox="0 0 330 250" aria-hidden="true"><defs>
      <linearGradient id="jroll" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".35" stop-color="var(--paper)"/><stop offset=".8" stop-color="#cfcabf"/><stop offset="1" stop-color="#a9a397"/></linearGradient>
      <linearGradient id="jsat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBF6EA"/><stop offset=".5" stop-color="#EDE2CC"/><stop offset="1" stop-color="#D9CBAE"/></linearGradient>
      <filter id="jsh" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="14" stdDeviation="10" flood-color="#3a3024" flood-opacity=".32"/></filter></defs>
      <g filter="url(#jsh)" transform="rotate(-8 165 125)"><g class="tube">
      <rect x="22" y="78" width="286" height="96" rx="10" fill="url(#jroll)"/><ellipse cx="308" cy="126" rx="13" ry="48" fill="#E4DFD4"/>
      <path d="M308 86a10 40 0 1 0 0.1 0" fill="none" stroke="#b7b0a3"/><path d="M308 100a6 26 0 1 0 0.1 0" fill="none" stroke="#c2bcaf"/>
      <text x="38" y="104" font-family="Old Standard TT" font-weight="700" font-size="7" letter-spacing="1.4" fill="var(--ink)">${esc(dateCaps)}</text>
      <text x="290" y="104" text-anchor="end" font-family="Old Standard TT" font-weight="700" font-size="7" letter-spacing="1.4" fill="var(--ink)">${esc(town)}</text>
      <line x1="38" y1="110" x2="290" y2="110" stroke="var(--ink)" stroke-width="1.6"/>
      <text x="40" y="146" font-family="${gothic ? 'UnifrakturMaguntia' : 'Playfair Display'}" font-weight="${gothic ? 400 : 900}" font-size="34" fill="var(--ink)" textLength="250" lengthAdjust="spacingAndGlyphs">${esc(gothic ? title : title.toUpperCase())}</text>
      <line x1="38" y1="156" x2="290" y2="156" stroke="var(--ink)" stroke-width=".8"/></g>
      <g class="bow"><rect x="150" y="76" width="22" height="100" fill="url(#jsat)"/>
      <path d="M161 124c-26-22-58-24-56-8 2 13 32 12 56 8zM161 124c26-22 58-24 56-8-2 13-32 12-56 8z" fill="url(#jsat)" stroke="#CDBFA2" stroke-width=".8"/>
      <path d="M158 126c-8 18-20 40-30 56l10 2c8-16 16-36 22-56zM164 126c8 18 18 40 26 58l9-4c-8-16-17-36-25-54z" fill="url(#jsat)" stroke="#CDBFA2" stroke-width=".8"/>
      <ellipse cx="161" cy="124" rx="9" ry="7" fill="#F1E8D4" stroke="#CDBFA2" stroke-width=".8"/></g></g></svg>`;
  }

  function render(ctx) {
    const { key, guest, orderId, isPreview, live, thanksMode, isSealed, sealedUntil, photoSrc } = ctx;
    const W = { ...ctx.W };
    const fr = key === 'gazette';
    const t = (en, frText) => (fr ? frText : en);
    if (!live) Object.assign(W, fr ? DEMO_FR : DEMO_EN);
    if (!live && fr) W.attire = W.attire && { ...W.attire, avoid: 'le blanc et l’ivoire' };
    if (!live && fr && W.guestNote) W.guestNote = 'Nous ne pouvions pas imaginer ce jour sans vous. Gardez-nous une danse, et vos plus belles chaussures.';
    const stock = STOCK[fr ? 'fr' : 'en'];
    const ads = (W.ads && W.ads.length ? W.ads : stock.ads).slice(0, 4);
    const quiz = (W.quiz && W.quiz.length ? W.quiz : stock.quiz).slice(0, 4);
    const when = new Date(W.when), dd = when.getDate(), mm = when.getMonth(), yy = when.getFullYear(), wd = when.getDay();
    const dateCaps = fr ? `${DAYS_FR[wd]} ${dd} ${MONTHS_FR[mm]} ${yy}` : `${DAYS[wd]} ${dd} ${MONTHS[mm]} ${yy}`;
    const hhmm = `${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}`;
    const townShort = String(W.town || '').split(',')[0].trim();
    const n1 = esc(W.name1), n2 = esc(W.name2);
    const title = DESIGNS[key];
    const deck = W.deck || t(`${W.name1} and ${W.name2} will say yes at ${W.venue}${townShort ? ', ' + townShort : ''}, on ${DAYS[wd]} ${dd} ${MONTHS[mm]}.`,
      `${W.name1} et ${W.name2} se disent oui au ${W.venue}${townShort ? ', ' + townShort : ''}, le ${DAYS_FR[wd]} ${dd} ${MONTHS_FR[mm]}.`);
    const mapUrl = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(W.address || `${W.venue}, ${W.town}`);
    if (fr && W.replyBy) W.replyBy = MONTHS.reduce((a, m, i) => a.replace(m, MONTHS_FR[i]), W.replyBy);
    const replyBy = W.replyBy ? t(`Kindly reply by ${W.replyBy}`, `Merci de répondre avant le ${W.replyBy}`) : t('Kindly reply', 'Merci de répondre');
    const AA = window.AttireArt, code = W.attire && AA && AA.CODES[W.attire.code];

    document.title = `${title} · ${W.name1} & ${W.name2}`;
    document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,900;1,400;1,700&family=Old+Standard+TT:ital,wght@0,400;0,700;1,400&family=UnifrakturMaguntia&family=Pinyon+Script&display=swap">');
    document.body.className = `journal v-${key}`;

    const top = `<div class="top"><span>${t('Vol. I · No. 1', 'Vol. I · N° 1')}</span><span>${t('Price: one dance', 'Prix : une danse')}</span></div>
      <div class="mast">${esc(title)}</div><div class="dl"><span>${esc(dateCaps)}</span><span>${esc(townShort)}</span></div>`;
    const foot = `<div class="foot">${t('Printed with love, delivered by link.', 'Imprimé avec amour, livré par lien.')} <a href="index.html">Lettres de Manam</a></div>`;
    let body;
    if (thanksMode) {
      body = `${top}<div class="head">${t('Merci!', 'Merci !')}</div>
        <div class="deck">${t(`A thank-you from ${n1} & ${n2}, married on ${esc(DAYS[wd])} ${dd} ${esc(MONTHS[mm])} at ${esc(W.venue)}.`, `Un merci de ${n1} et ${n2}, mariés le ${esc(DAYS_FR[wd])} ${dd} ${esc(MONTHS_FR[mm])} au ${esc(W.venue)}.`)}</div>
        ${W.thanks.length ? `<h2>${t('A note for you', 'Un mot pour vous')}</h2><div class="cols">${W.thanks.map((p, i) => `<p class="${i ? '' : 'first'}">${esc(p)}</p>`).join('')}</div>` : ''}
        ${W.photos ? `<h2>${t('The day in pictures', 'La journée en images')}</h2><div class="photos">${Array.from({ length: W.photos }, (_, i) => W.demoThanks ? `<div class="eng">${manor()}</div>` : `<img src="${photoSrc(i)}" alt="" loading="lazy">`).join('')}</div>` : ''}
        ${W.gallery ? `<a class="btn" href="${esc(W.gallery)}" target="_blank" rel="noopener">${t('See all our photos', 'Voir toutes nos photos')}</a>` : ''}${foot}`;
    } else {
      const story = W.story || [];
      body = `${top}
      <div class="head">${n1} &amp; ${n2}<br>${t('to wed', 'disent oui')}</div>
      <div class="deck">${esc(deck)}</div>
      <div class="by">${esc(W.hosts && live && W.hosts !== 'Together with their families' ? W.hosts : t('Special edition · Reported by those who love them', 'Édition spéciale · Par ceux qui les aiment'))}</div>
      <div class="eng">${manor()}</div>
      <div class="cap">${esc(W.venue)}${W.town ? ', ' + esc(W.town) : ''}. ${t(`Guests are expected at ${hhmm}.`, `Les invités sont attendus à ${hhmm}.`)}</div>
      <div class="links"><a href="${mapUrl}" target="_blank" rel="noopener">${t('Open the map', 'Ouvrir la carte')}</a><a href="#" id="jics">${t('Add to calendar', 'Ajouter au calendrier')}</a></div>
      <div class="jcount" id="jcount"></div>
      ${W.guestNote ? `<div class="note"><b>${t('A note for', 'Un mot pour')} ${esc(guest || W.noteName || t('you', 'vous'))}</b><p>${esc(W.guestNote)}</p></div>` : ''}
      ${story.length ? `<h2>${t('The Story', 'Leur histoire')}</h2><div class="cols">${story.map(([y, h, p], i) => `${h || y ? `<h3>${y ? `<small>${esc(y)}</small>` : ''}${esc(h)}</h3>` : ''}<p class="${i ? '' : 'first'}">${esc(p)}</p>`).join('')}</div>` : ''}
      ${W.video ? `<h2>${t('A message from the couple', 'Un message des mariés')}</h2><div class="video">${W.video === 'demo' ? `<div class="demo">${t('Your video message plays here', 'Votre message vidéo se joue ici')}</div>` : `<iframe src="${esc(W.video)}" title="Video" loading="lazy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`}</div>` : ''}
      ${W.programme.length ? `<h2>${t('The Day', 'Le programme')}</h2><ul class="day">${W.programme.map(([, tm, w, p]) => `<li><b>${esc(tm)}</b><span>${esc(w)}${p ? `<i>${esc(p)}</i>` : ''}</span></li>`).join('')}</ul>` : ''}
      <div class="two"><div><h4>${t('Forecast', 'Météo')}</h4><div class="wx">100%</div><p>${t('chance of happy tears by the evening.', 'de chances de larmes de joie en soirée.')}</p></div>
        <div><h4>${t('Dress code', 'Tenue')}</h4><p>${code ? `${esc(fr ? code.fr : code.en)}. ${esc(fr ? code.lineFr : code.lineEn)}.${W.attire.avoid ? ' ' + t('Kindly avoid', 'Merci d’éviter') + ' ' + esc(W.attire.avoid) + '.' : ''}` : esc(((W.faq || []).find(([h]) => /dress|tenue/i.test(h)) || [, t('Come as you feel most beautiful.', 'Venez comme vous vous sentez le plus beau.')])[1])}</p></div></div>
      ${W.menu && W.menu.length ? `<h2>${t('On the Menu', 'Au menu')}</h2><div class="menu">${W.menu.map(([c, d]) => `${c ? `<em>${esc(c)}</em>` : ''}${esc(d)}`).join('<br>')}</div>` : ''}
      ${(W.faq || []).length ? `<h2>${t('Good to Know', 'Bon à savoir')}</h2><dl class="faq">${W.faq.map(([h, p]) => `<dt>${esc(h)}</dt><dd>${esc(p)}</dd>`).join('')}</dl>` : ''}
      <h2>${t('Classifieds', 'Petites annonces')}</h2><div class="ads">${ads.map(([h, p]) => `<div class="ad"><b>${esc(h)}</b>${esc(p)}</div>`).join('')}</div>
      <h2>${t('The Quiz', 'Le quiz')}</h2><div class="quiz"><ol>${quiz.map((qq) => `<li>${esc(qq)}<br><button type="button">${n1}</button><button type="button">${n2}</button></li>`).join('')}</ol></div>
      ${W.wishes || !orderId ? `<a class="btn o" href="wishes.html?id=${esc(orderId || '')}${orderId ? '' : '&demo'}" target="_blank" rel="noopener">${t('Leave the couple a wish', 'Laisser un vœu aux mariés')}</a>` : ''}
      <h2 id="rsvp">R.S.V.P.</h2><p class="small" style="text-align:center;margin-top:0">${esc(replyBy)}</p>
      <div id="jr"><form id="rf" novalidate>
        <label for="rn">${t('Your name', 'Votre nom')}</label><input id="rn" name="name" autocomplete="name" value="${esc(guest)}">
        <label>${t('Will you join us?', 'Serez-vous des nôtres ?')}</label><div class="jchoice"><label><input type="radio" name="come" value="yes"><span>${t('Joyfully accepts', 'Avec joie')}</span></label><label><input type="radio" name="come" value="no"><span>${t('Regretfully declines', 'Avec regret')}</span></label></div>
        <label for="rg">${t('Number of guests', 'Nombre de personnes')}</label><select id="rg" name="guests">${[1, 2, 3, 4, 5].map((x) => `<option>${x}</option>`).join('')}</select>
        <label for="rd">${t('Dietary wishes', 'Régime alimentaire')}</label><input id="rd" name="diet" placeholder="${t('Vegetarian, allergies…', 'Végétarien, allergies…')}">
        <label for="rs">${t('A song that will get you dancing', 'Une chanson pour vous faire danser')}</label><input id="rs" name="song">
        <label for="rm">${t('A note for the couple', 'Un mot pour les mariés')}</label><textarea id="rm" name="note"></textarea>
        <button class="btn" type="submit">${t('Send my reply', 'Envoyer ma réponse')}</button><div class="err" id="re" role="alert"></div>
        <p class="small">${t(`Only ${n1} & ${n2} and their stationer can see your reply.`, `Seuls ${n1} et ${n2} et leur papetier voient votre réponse.`)} <a href="privacy.html" target="_blank" rel="noopener">${t('Privacy', 'Confidentialité')}</a></p>
      </form></div>${foot}`;
    }
    const intro = `<div id="roll"><div class="k">${esc(thanksMode ? t('A thank-you edition', 'Édition merci') : guest ? t(`A special edition for ${guest}`, `Édition spéciale pour ${guest}`) : t('A special edition', 'Édition spéciale'))}</div>
      <button type="button" aria-label="${t('Untie the ribbon', 'Dénouer le ruban')}">${rolled(title, dateCaps.toUpperCase(), townShort.toUpperCase(), fr)}</button>
      <div class="n">${n1} &amp; ${n2}</div><div class="t" id="jhint">${t('Tap the ribbon to read', 'Tirez le ruban pour lire')}</div></div>`;
    document.body.innerHTML = `${intro}<main class="paper">${live && live.sealed ? '' : body}</main>`;
    const B = document.body, roll = document.getElementById('roll');

    /* arriving rolled; sealed until a date, the ribbon will not come undone */
    const hint = document.getElementById('jhint');
    if (isSealed) {
      const od = new Date(sealedUntil), opens = fr ? `${od.getDate()} ${MONTHS_FR[od.getMonth()]}` : `${od.getDate()} ${MONTHS[od.getMonth()]}`;
      const lock = () => { let s = Math.max(0, Math.floor((sealedUntil - Date.now()) / 1000)); if (!s) { location.reload(); return; }
        const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60); s -= m * 60;
        hint.innerHTML = `${t('Opens on', 'S’ouvre le')} ${esc(opens)}<br><b>${d ? d + t(' days · ', ' jours · ') : ''}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}</b>`; };
      lock(); setInterval(lock, 1000);
    }
    const open = () => {
      if (isSealed) { roll.classList.remove('locked'); void roll.offsetWidth; roll.classList.add('locked'); return; }
      if (B.classList.contains('untied')) return;
      B.classList.add('untied'); scrollTo(0, 0);
      setTimeout(() => { B.classList.add('flat'); roll.remove(); }, 1700);
    };
    roll.querySelector('button').addEventListener('click', open);
    if (ctx.skipIntro && !isSealed) { B.classList.add('flat'); roll.remove(); }

    /* countdown */
    const cEl = document.getElementById('jcount');
    const tick = () => { if (!cEl) return; let s = Math.max(0, Math.floor((when.getTime() - Date.now()) / 1000));
      const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60);
      cEl.innerHTML = [[d, t('Days', 'Jours')], [h, t('Hours', 'Heures')], [m, t('Minutes', 'Minutes')]].map(([v, l]) => `<div><b>${String(v).padStart(2, '0')}</b><small>${l}</small></div>`).join(''); };
    tick(); setInterval(tick, 30000);

    /* the quiz: guests tap their guess */
    document.querySelectorAll('.quiz li').forEach((li) => li.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; li.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }));

    /* calendar file */
    document.getElementById('jics')?.addEventListener('click', (e) => {
      e.preventDefault();
      const st = when, en = new Date(st.getTime() + 10 * 3600e3), f = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
      const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lettres de Manam//Newspaper//EN', 'BEGIN:VEVENT', `UID:${f(st)}-${(W.initials || []).join('')}@lettresdemanam`, `DTSTAMP:${f(new Date())}`,
        `DTSTART:${f(st)}`, `DTEND:${f(en)}`, `SUMMARY:${t('Wedding of', 'Mariage de')} ${W.name1} & ${W.name2}`, `LOCATION:${W.address || W.venue}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = `${W.name1}-and-${W.name2}-wedding.ics`; a.click();
    });

    /* RSVP: the same replies as the letters, sent to the couple's private page */
    const form = document.getElementById('rf');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const err = document.getElementById('re');
      if (!String(data.name || '').trim()) { err.textContent = t('Please write your name.', 'Merci d’écrire votre nom.'); return; }
      if (!data.come) { err.textContent = t('Please let us know if you can come.', 'Dites-nous si vous serez là.'); return; }
      if (orderId) {
        const btn = form.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = t('Sending…', 'Envoi…'); err.textContent = '';
        try {
          const r = await fetch('/api/lettre/rsvp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: orderId, ...data }) });
          if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Something went wrong.');
        } catch (x) { err.textContent = x.message + ' ' + t('Please try again.', 'Merci de réessayer.'); btn.disabled = false; btn.textContent = t('Send my reply', 'Envoyer ma réponse'); return; }
      } else if (!isPreview) { try { localStorage.setItem('lettre-rsvp-' + key, JSON.stringify({ ...data, at: new Date().toISOString() })); } catch {} }
      const first = esc(String(data.name).trim().split(' ')[0]);
      document.getElementById('jr').innerHTML = `<div class="merci"><div class="h">Merci</div><p>${data.come === 'yes' ? t(`We can't wait to celebrate with you, ${first}.`, `Nous avons hâte de fêter ça avec vous, ${first}.`) : t(`You will be missed, ${first}. Thank you for letting us know.`, `Vous nous manquerez, ${first}. Merci de nous avoir prévenus.`)}</p></div>`;
    });
  }
  return { DESIGNS, render };
})();
