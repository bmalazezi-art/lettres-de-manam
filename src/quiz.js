// "Find your suite": five questions, one at a time. Each answer gives points to the suites that suit it;
// the suite with the most points is shown, drawn live with the couple's names, with two more to consider.
// quiz.html?r=<suite> opens straight on a result (that is the link people share).
(function () {
  const C = window.CATALOG || {};
  const QUESTIONS = [
    { q: 'Where does your heart live?', a: [
      ['Paris', { cygne: 3, cygnes: 2, ondine: 2, valmont: 3, champagne: 3, manam: 3, belle: 3, rose: 3, opera: 3 }],
      ['London', { kensington: 4, hartwell: 3, ashcombe: 2, signature: 2, ivoire: 1 }],
      ['The Riviera', { riva: 3, riviera: 4, cotedazur: 4, voile: 3, oliveraie: 2, lumieres: 1 }],
      ['Italy', { glicine: 4, vigna: 4, zagara: 4, riva: 2 }],
      ['America', { hollis: 5, kensington: 2, signature: 2 }],
      ['The countryside', { montvallon: 3, ashcombe: 4, hartwell: 3, oliveraie: 3, jardin: 2, sage: 2, lys: 1 }]] },
    { q: 'Where will you say yes?', a: [
      ['A château', { cygnes: 3, montvallon: 2, valmont: 4, manam: 3, champagne: 2, belle: 1, opera: 1 }],
      ['A garden or a vineyard', { vigna: 4, glicine: 3, jardin: 3, lys: 3, oliveraie: 3, sage: 3, roseantique: 1 }],
      ['By the sea', { zagara: 3, glicine: 2, riva: 3, riviera: 3, cotedazur: 3, voile: 3, lumieres: 1 }],
      ['A country house or a church', { hollis: 3, ashcombe: 3, hartwell: 3, ivoire: 2, kensington: 1 }],
      ['A grand ballroom in town', { ondine: 2, cygne: 2, opera: 3, kensington: 3, signature: 3, champagne: 1 }],
      ['A forest or under old trees', { foret: 5, jardin: 2 }]] },
    { q: 'Which colours feel like you?', colours: true, a: [
      ['Ivory & champagne', { ivoire: 3, signature: 3, champagne: 2, valmont: 2, manam: 1 }, ['#EFE7D6', '#E3D2B4']],
      ['Bordeaux & gold', { vigna: 2, hollis: 1, ondine: 3, montvallon: 2, cygne: 2, opera: 4, manam: 2, valmont: 2, hartwell: 2, champagne: 1 }, ['#5A1E29', '#C2A064']],
      ['Sage & olive', { sage: 3, belle: 3, oliveraie: 3, ashcombe: 2, jardin: 2, foret: 1 }, ['#A9B596', '#6E7A50']],
      ['Blush & dusty rose', { rose: 4, roseantique: 4 }, ['#E8CFCB', '#C9A0A0']],
      ['Navy & midnight', { hollis: 3, zagara: 2, riva: 2, cygnes: 2, kensington: 3, cotedazur: 3, lumieres: 3, riviera: 1 }, ['#25304A', '#9DB1C6']],
      ['Lavender & soft blue', { glicine: 4, salon: 4, cygnes: 3, cygne: 2, riva: 2, lys: 5, voile: 1 }, ['#B5AACB', '#C9D4E3']]] },
    { q: 'And the feeling?', a: [
      ['Timeless & formal', { hollis: 4, montvallon: 3, kensington: 3, signature: 3, hartwell: 2, ivoire: 2, opera: 1 }],
      ['Romantic & soft', { glicine: 3, cygne: 3, cygnes: 3, rose: 2, roseantique: 2, valmont: 2, voile: 2, ivoire: 1, lys: 1 }],
      ['A little enchanted', { foret: 3, jardin: 3, lys: 2, manam: 1 }],
      ['Effortless & sunlit', { zagara: 3, vigna: 2, oliveraie: 3, riviera: 2, cotedazur: 2, sage: 2, belle: 1 }]] },
    { q: 'When does the party begin?', a: [
      ['In the afternoon sun', { glicine: 2, vigna: 2, oliveraie: 2, jardin: 2, sage: 2, ashcombe: 2, belle: 1, hartwell: 1 }],
      ['At golden hour', { zagara: 2, vigna: 1, riviera: 3, cotedazur: 2, voile: 2, champagne: 1, rose: 1 }],
      ['Under candlelight & stars', { salon: 3, montvallon: 3, ondine: 2, lumieres: 4, opera: 2, foret: 2, valmont: 1, manam: 1 }]] }
  ];
  const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
  const $ = (s) => document.querySelector(s);
  const card = $('[data-q-card]'), results = $('[data-q-results]');
  let step = 0, picks = [];

  function score() {
    const s = {};
    Object.keys(C).forEach((id) => { if (!C[id].cards && !C[id].digitalOnly && !C[id].portrait) s[id] = 0; });
    picks.forEach((ai, qi) => { for (const [id, p] of Object.entries(QUESTIONS[qi].a[ai][1])) if (id in s) s[id] += p; });
    // ties: the newer, more characterful suites first, then catalogue order
    const order = Object.keys(s);
    return order.sort((a, b) => s[b] - s[a] || order.indexOf(a) - order.indexOf(b));
  }

  function show() {
    const Q = QUESTIONS[step];
    $('[data-q-progress]').innerHTML = QUESTIONS.map((_, i) => `<span class="${i < step ? 'done' : i === step ? 'now' : ''}"></span>`).join('');
    $('[data-q-num]').textContent = `QUESTION ${ROMAN[step]} OF V`;
    $('[data-q-title]').textContent = Q.q;
    $('[data-q-answers]').setAttribute('aria-label', Q.q);
    $('[data-q-answers]').innerHTML = Q.a.map(([label, , cols], i) => `<button type="button" class="q-answer" data-a="${i}">${cols ? `<span class="q-dots">${cols.map((c) => `<i style="background:${c}"></i>`).join('')}</span>` : ''}<span>${label.replace(/&/g, '&amp;')}</span></button>`).join('');
    $('[data-q-back]').hidden = step === 0;
    card.classList.remove('turn'); void card.offsetWidth; card.classList.add('turn');
  }

  function names() {
    const f = $('[data-q-names]');
    return { name1: f.name1.value.trim(), name2: f.name2.value.trim(), language: 'English' };
  }
  function draw() {
    const el = results.querySelector('.q-result:not([hidden]) .art.live');
    if (el && window.Preview) try { window.Preview.draw(el, names()); } catch (e) { /* the default names stay */ }
  }

  function result(top, also) {
    card.hidden = true;
    results.hidden = false;
    results.querySelectorAll('[data-result]').forEach((r) => { r.hidden = r.dataset.result !== top; });
    const link = (id) => `<a href="${C[id].page}">${C[id].name}</a>`;
    $('[data-q-also]').innerHTML = also.length ? `Also lovely for you: ${also.map(link).join(' &amp; ')}` : '';
    draw();
    history.replaceState(null, '', `quiz.html?r=${top}${also.length ? '&also=' + also.join(',') : ''}`);
    results.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  $('[data-q-answers]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    picks[step] = Number(b.dataset.a);
    b.classList.add('chosen');
    setTimeout(() => {
      if (step < QUESTIONS.length - 1) { step++; show(); return; }
      const ranked = score();
      result(ranked[0], ranked.slice(1, 3));
    }, 220);
  });
  $('[data-q-back]').addEventListener('click', () => { if (step > 0) { step--; show(); } });
  $('[data-q-again]').addEventListener('click', () => {
    step = 0; picks = [];
    results.hidden = true; card.hidden = false;
    history.replaceState(null, '', 'quiz.html');
    show();
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('[data-q-share]').addEventListener('click', async () => {
    const top = results.querySelector('.q-result:not([hidden])');
    const name = top ? top.querySelector('.q-suite').textContent : '';
    const data = { title: 'Find your suite · Lettres de Manam', text: `My wedding invitation is ${name}. Which one is yours?`, url: location.href };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(location.href);
      $('[data-q-copied]').hidden = false;
    } catch (e) { /* closed the share sheet */ }
  });

  // Names: the ones typed on the home page, or typed here.
  const nf = $('[data-q-names]');
  try {
    const saved = JSON.parse(localStorage.getItem('mv-names') || 'null');
    if (saved) { nf.name1.value = saved.name1 || ''; nf.name2.value = saved.name2 || ''; }
  } catch (e) { /* storage not available */ }
  let t;
  nf.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      draw();
      try { const old = JSON.parse(localStorage.getItem('mv-names') || '{}'); localStorage.setItem('mv-names', JSON.stringify({ ...old, ...names() })); } catch (e) { /* ignore */ }
    }, 220);
  });

  // A shared link opens on its result.
  const q = new URLSearchParams(location.search);
  const r = q.get('r');
  if (r && C[r] && results.querySelector(`[data-result="${r}"]`)) {
    const also = (q.get('also') || '').split(',').filter((id) => C[id] && id !== r).slice(0, 2);
    result(r, also);
    setTimeout(() => window.scrollTo(0, 0), 0);
  } else show();
})();
