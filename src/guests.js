// Reads the couple's guest list, table plan, menu and envelope addresses from what they typed.
// Shared by the order page, the price check on the server and the print files, so all three agree.
(function (root) {
  const clean = (t, n = 80) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const NUM_WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty',
    'Twenty-One', 'Twenty-Two', 'Twenty-Three', 'Twenty-Four', 'Twenty-Five', 'Twenty-Six', 'Twenty-Seven', 'Twenty-Eight', 'Twenty-Nine', 'Thirty'];
  const FR_WORDS = ['', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix', 'Onze', 'Douze', 'Treize', 'Quatorze', 'Quinze', 'Seize', 'Dix-sept', 'Dix-huit', 'Dix-neuf', 'Vingt',
    'Vingt et un', 'Vingt-deux', 'Vingt-trois', 'Vingt-quatre', 'Vingt-cinq', 'Vingt-six', 'Vingt-sept', 'Vingt-huit', 'Vingt-neuf', 'Trente'];

  // Guest list: one guest per line, the table after a dash or a tab: "Marie Laurent - 3" or "Marie Laurent - Rose".
  function list(text) {
    return String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 1000).map((l) => {
      const m = l.match(/^(.*?)(?:\s+[-–—]\s+|\t+|\s*\|\s*)([^-–—\t|]+)$/);
      return m ? { name: clean(m[1], 60), table: clean(m[2], 30) } : { name: clean(l, 60), table: '' };
    }).filter((g) => g.name);
  }

  // The tables, in a sensible order (numbers first, then names), each with its guests.
  function tables(guests) {
    const map = new Map();
    for (const g of guests) if (g.table) { if (!map.has(g.table)) map.set(g.table, []); map.get(g.table).push(g.name); }
    return [...map.entries()].sort((a, b) => {
      const na = parseInt(a[0], 10), nb = parseInt(b[0], 10);
      if (!isNaN(na) && !isNaN(nb)) return na - nb;
      if (!isNaN(na)) return -1;
      if (!isNaN(nb)) return 1;
      return a[0].localeCompare(b[0]);
    }).map(([name, names]) => ({ name, guests: names }));
  }

  // How many tables need a number card: from the guest list, or the number the couple typed.
  function tableCount(form) {
    const t = tables(list(form.guestList)).length;
    return t || Math.max(0, Math.min(60, parseInt(form.tableCount, 10) || 0));
  }
  // The table names or numbers to print, one card each.
  function tableNames(form) {
    const t = tables(list(form.guestList)).map((x) => x.name);
    if (t.length) return t;
    return Array.from({ length: tableCount(form) }, (_, i) => String(i + 1));
  }
  // "3" becomes "Three"; a named table keeps its name.
  function tableWord(t, fr) {
    const n = parseInt(t, 10);
    if (String(n) === String(t).trim() && n > 0 && n <= 30) return (fr ? FR_WORDS : NUM_WORDS)[n];
    return t;
  }

  // Envelope addresses: one guest per block (a blank line between), names first, then the address.
  // A paste from a spreadsheet works too: one row per guest, the columns separated by tabs.
  function addresses(text) {
    const t = String(text || '').replace(/\r/g, '').trim();
    if (!t) return [];
    const rows = t.split('\n');
    let blocks;
    if (!/\n\s*\n/.test(t) && rows.some((r) => r.includes('\t'))) blocks = rows.map((r) => r.split('\t'));
    else blocks = t.split(/\n\s*\n/).map((b) => b.split('\n'));
    return blocks.map((b) => b.map((x) => clean(x, 60)).filter(Boolean)).filter((b) => b.length)
      .slice(0, 1000).map((b) => ({ name: b[0], lines: b.slice(1, 5) }));
  }

  // The menu: one course per line, "Starter: Burrata with heirloom tomatoes".
  function menu(text) {
    return String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 6).map((l) => {
      const i = l.indexOf(':');
      return i > 0 ? { course: clean(l.slice(0, i), 30), dish: clean(l.slice(i + 1), 110) } : { course: '', dish: clean(l, 110) };
    });
  }

  // Notes: one guest (or household) per line, with an optional personal line after a colon:
  //   "Marie & Luc: We can't wait to dance with you again."  Anyone without one gets the couple's message.
  function notes(text) {
    return String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 1000).map((l) => {
      const i = l.indexOf(':');
      return i > 0 ? { name: clean(l.slice(0, i), 60), text: clean(l.slice(i + 1), 260) } : { name: clean(l, 60), text: '' };
    }).filter((n) => n.name);
  }
  const wishCount = (form) => (form.wishCount === undefined || form.wishCount === '' ? 0 : Math.max(20, Math.min(500, parseInt(form.wishCount, 10) || 0)));

  // How many of each piece a printed order needs.
  function counts(form) {
    return {
      guests: Math.max(0, parseInt(form.guests, 10) || 0),
      names: list(form.guestList).length,
      tables: tableCount(form),
      addresses: addresses(form.addresses).length,
      notes: notes(form.noteList).length,
      wishes: wishCount(form)
    };
  }

  const api = { list, tables, tableCount, tableNames, tableWord, addresses, menu, notes, counts };
  root.Guests = api;
})(typeof window !== 'undefined' ? window : globalThis);
