// The Palette Studio: choose colours, see the wedding party dressed in them, save or share the picture,
// and carry the colours into a dress code card or a printed wedding party portrait.
// palette.html?c=sage,gold&m=4&g=4&s=ivory opens on a palette (the link people share).
(function () {
  const A = window.AttireArt, PA = window.PaletteArt, C = window.CATALOG || {};
  const $ = (id) => document.getElementById(id);
  const PRESETS = [
    ['Sage & Gold', ['sage', 'olive', 'champagne', 'gold'], 'ivory'],
    ['Navy & Champagne', ['navy', 'dustyblue', 'champagne', 'ivory'], 'navy'],
    ['Bordeaux & Ivory', ['bordeaux', 'dustyrose', 'champagne', 'ivory'], 'charcoal'],
    ['Dusty Blue & Sand', ['dustyblue', 'taupe', 'champagne'], 'sand'],
    ['Olive & Terracotta', ['olive', 'terracotta', 'butter', 'champagne'], 'sand'],
    ['Emerald & Gold', ['emerald', 'gold', 'champagne'], 'charcoal'],
    ['Lavender & Sage', ['lavender', 'sage', 'ivory'], 'ivory'],
    ['Champagne & Taupe', ['champagne', 'taupe', 'ivory', 'gold'], 'sand']
  ];
  const state = { colours: ['sage', 'olive', 'champagne', 'gold'], maids: 4, men: 4, suit: 'ivory', names: '' };
  const q = new URLSearchParams(location.search);
  try { Object.assign(state, JSON.parse(localStorage.getItem('mv-palette') || '{}')); } catch (e) { /* storage not available */ }
  if (q.get('c')) state.colours = q.get('c').split(',').filter((id) => A.colourOf(id)).slice(0, 5);
  if (q.has('m')) state.maids = Math.max(0, Math.min(6, parseInt(q.get('m'), 10) || 0));
  if (q.has('g')) state.men = Math.max(0, Math.min(6, parseInt(q.get('g'), 10) || 0));
  if (PA.SUITS[q.get('s')]) state.suit = q.get('s');

  // the controls
  $('presets').innerHTML = PRESETS.map(([name, ids], i) => `<button type="button" data-preset="${i}"><i>${ids.map((id) => `<b style="background:${A.colourOf(id)}"></b>`).join('')}</i>${name}</button>`).join('');
  $('colours').innerHTML = A.PALETTE.map(([id, name, hex]) => `<button type="button" data-c="${id}" aria-pressed="false" title="${name}"><span style="background:${hex}"></span><i>${name}</i></button>`).join('');
  for (const el of [$('maids'), $('men')]) el.innerHTML = [0, 1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}">${n}</option>`).join('');
  $('suit').innerHTML = Object.entries(PA.SUIT_NAMES).map(([id, name]) => `<option value="${id}">${name}</option>`).join('');

  const link = () => `palette.html?c=${state.colours.join(',')}&m=${state.maids}&g=${state.men}&s=${state.suit}`;
  let busy = null;
  async function render() {
    document.querySelectorAll('[data-c]').forEach((b) => { const i = state.colours.indexOf(b.dataset.c); b.setAttribute('aria-pressed', String(i >= 0)); b.dataset.n = i >= 0 ? i + 1 : ''; });
    $('maids').value = state.maids; $('men').value = state.men; $('suit').value = state.suit; $('names').value = state.names;
    try { localStorage.setItem('mv-palette', JSON.stringify(state)); } catch (e) { /* storage not available */ }
    history.replaceState(null, '', link());
    const cols = state.colours.join(',');
    // where the colours go next
    const suites = PA.suitesFor(state.colours).filter((id) => C[id]);
    $('toCard').href = `order.html?suite=${suites[0] || 'champagne'}&pieces=invitation,attire&attireColours=${cols}`;
    $('toPortrait').href = `order.html?suite=portrait&pieces=portrait&attireColours=${cols}&maids=${state.maids}&men=${state.men}&groomSuit=${state.suit}`;
    $('suites').innerHTML = suites.map((id) => `<a href="${C[id].page}"><img src="pins/${id}.jpg" alt="" loading="lazy" onerror="this.remove()">${C[id].name}</a>`).join('');
    // draw (one at a time; the last change wins)
    const job = Symbol(); busy = job;
    await new Promise((r) => setTimeout(r, 60));
    if (busy !== job) return;
    await PA.draw($('art'), { colours: state.colours, maids: state.maids, men: state.men, groomSuit: state.suit, names: state.names.trim() });
  }

  $('presets').addEventListener('click', (e) => { const b = e.target.closest('[data-preset]'); if (!b) return; const [, ids, suit] = PRESETS[b.dataset.preset]; state.colours = ids.slice(); state.suit = suit; render(); });
  $('colours').addEventListener('click', (e) => {
    const b = e.target.closest('[data-c]'); if (!b) return;
    const id = b.dataset.c, i = state.colours.indexOf(id);
    if (i >= 0) { if (state.colours.length > 1) state.colours.splice(i, 1); } else if (state.colours.length < 5) state.colours.push(id);
    render();
  });
  $('maids').addEventListener('change', (e) => { state.maids = +e.target.value; render(); });
  $('men').addEventListener('change', (e) => { state.men = +e.target.value; render(); });
  $('suit').addEventListener('change', (e) => { state.suit = e.target.value; render(); });
  let t; $('names').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { state.names = e.target.value.slice(0, 40); render(); }, 300); });

  const fileName = () => `wedding-palette-${state.colours.join('-')}.png`;
  $('download').addEventListener('click', () => $('art').toBlob((blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fileName(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }, 'image/png'));
  $('share').addEventListener('click', async () => {
    const url = new URL(link(), location.href).href, text = `Our wedding colours: ${PA.title(state.colours)}`;
    try {
      const blob = await new Promise((r) => $('art').toBlob(r, 'image/png'));
      const file = new File([blob], fileName(), { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Our wedding colours', text: text + ' ' + url }); return; }
      if (navigator.share) { await navigator.share({ title: 'Our wedding colours', text, url }); return; }
      await navigator.clipboard.writeText(url); $('copied').hidden = false;
    } catch (e) { /* the share sheet was closed */ }
  });
  render();
})();
