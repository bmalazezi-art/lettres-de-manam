// Live preview: redraws the invitation with the customer's own names, date and venues as they type.
(function () {
  const EN_ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth', 'twenty-first', 'twenty-second', 'twenty-third', 'twenty-fourth', 'twenty-fifth', 'twenty-sixth', 'twenty-seventh', 'twenty-eighth', 'twenty-ninth', 'thirtieth', 'thirty-first'];
  const EN_NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const EN_MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const EN_DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const FR_NUM = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf', 'vingt', 'vingt et un', 'vingt-deux', 'vingt-trois', 'vingt-quatre', 'vingt-cinq', 'vingt-six', 'vingt-sept', 'vingt-huit', 'vingt-neuf', 'trente', 'trente et un'];
  const FR_TENS = { 4: 'quarante', 5: 'cinquante', 6: 'soixante', 7: 'soixante-dix', 8: 'quatre-vingt', 9: 'quatre-vingt-dix' };
  const FR_MONTH = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const FR_DAY = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];

  const en2 = (n) => (n < 20 ? EN_NUM[n] : EN_TENS[Math.floor(n / 10)] + (n % 10 ? '-' + EN_NUM[n % 10] : ''));
  const fr2 = (n) => {
    if (n <= 31) return FR_NUM[n];
    const t = Math.floor(n / 10), u = n % 10;
    if (t === 7 || t === 9) return (t === 7 ? 'soixante' : 'quatre-vingt') + (n % 20 === 11 && t === 7 ? ' et onze' : '-' + FR_NUM[10 + u]);
    return FR_TENS[t] + (u === 1 && t < 8 ? ' et un' : u ? '-' + FR_NUM[u] : t === 8 ? 's' : '');
  };
  const enYear = (y) => (y >= 2000 && y < 2100 ? 'two thousand' + (y % 100 ? ' and ' + en2(y % 100) : '') : String(y));
  const frYear = (y) => (y >= 2000 && y < 2100 ? 'deux mille' + (y % 100 ? ' ' + fr2(y % 100) : '') : String(y));
  const roman = (n) => ROMAN.reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, '');
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // "NICE, FRANCE" → "Nice, France"
  const titleTown = (t) => t.toLowerCase().replace(/(^|[\s,'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/ (De|Du|Des|La|Le|Les|Sur|En|Et|Of|On)(?= )/g, (m) => m.toLowerCase());

  function enTime(h, m) {
    const h12 = h % 12 || 12, next = (h + 1) % 12 || 12;
    if (m === 0) return EN_NUM[h12] + " o'clock";
    if (m === 30) return 'half past ' + EN_NUM[h12];
    if (m === 15) return 'quarter past ' + EN_NUM[h12];
    if (m === 45) return 'quarter to ' + EN_NUM[next];
    return EN_NUM[h12] + ' ' + (m < 10 ? "o'" + en2(m) : en2(m));
  }
  const enPart = (h) => (h < 12 ? 'in the morning' : h < 17 ? 'in the afternoon' : 'in the evening');
  function frTime(h, m) {
    const hh = h === 1 ? 'une heure' : (h === 21 ? 'vingt et une' : fr2(h)) + ' heures';
    if (!m) return hh;
    if (m === 30) return hh + ' trente';
    return hh + ' ' + fr2(m);
  }

  // The customer's answers, turned into the words each invitation needs.
  function words(f) {
    const fr = f.language === 'French' || f.language === 'French & English';
    const both = f.language === 'French & English';
    const first = (s) => (s || '').trim().split(/\s+/)[0] || '';
    const n1 = (f.name1 || '').trim(), n2 = (f.name2 || '').trim();
    const [venue, ...townParts] = (f.ceremony || '').split(',').map((x) => x.trim());
    const town = townParts.join(', ');
    const reception = (f.reception || '').split(',')[0].trim();
    const out = {};
    if (n1) out.name1 = first(n1);
    if (n2) out.name2 = first(n2);
    out.fullName2 = n2;
    if (venue) out.venue = venue;
    if (town) out.town = town.toUpperCase();
    if (reception) out.reception = reception;
    if (n1 && n2) out.initialsAmp = (f.initials || '').trim() || `${n1[0].toUpperCase()} & ${n2[0].toUpperCase()}`;
    if (f.initials || (n1 && n2)) out.initialsSpace = (f.initials || '').trim() || `${n1[0].toUpperCase()} ${n2[0].toUpperCase()}`;

    if (f.weddingDate) {
      const d = new Date(f.weddingDate + 'T12:00:00');
      const day = d.getDate(), mon = d.getMonth(), y = d.getFullYear(), wd = d.getDay();
      out.year = y;
      out.dateNum = `${String(day).padStart(2, '0')} · ${String(mon + 1).padStart(2, '0')} · ${y}`;
      if (fr) {
        out.dateLine = `${cap(FR_DAY[wd])}, le ${day === 1 ? 'premier' : FR_NUM[day]} ${FR_MONTH[mon]}`;
        out.yearWords = frYear(y).toUpperCase();
        out.dateCaps = `${FR_DAY[wd]} ${day} ${FR_MONTH[mon]} ${y}`.toUpperCase();
        out.dateLower = `le ${FR_DAY[wd]} ${day === 1 ? 'premier' : FR_NUM[day]} ${FR_MONTH[mon]}`;
      } else {
        out.dateLine = `${EN_DAY[wd]}, the ${EN_ORD[day]} of ${EN_MONTH[mon]}`;
        out.dateLineNoComma = `${EN_DAY[wd]} the ${EN_ORD[day]} of ${EN_MONTH[mon]}`;
        out.yearWords = enYear(y).toUpperCase();
        out.dateCaps = `${EN_DAY[wd]} ${day} ${EN_MONTH[mon]} ${y}`.toUpperCase();
        out.dateLower = `${EN_DAY[wd]} the ${EN_ORD[day]} of ${EN_MONTH[mon]}`;
      }
    }
    if (f.weddingTime) {
      const [h, m] = f.weddingTime.split(':').map(Number);
      out.timeWords = fr ? frTime(h, m) : enTime(h, m);
      out.timePhrase = fr ? 'à ' + frTime(h, m) : 'at ' + enTime(h, m) + ' ' + enPart(h);
    }
    if (f.rsvpBy) {
      const r = new Date(f.rsvpBy + 'T12:00:00');
      out.rsvpLine = fr ? `Merci de répondre avant le ${r.getDate() === 1 ? 'premier' : FR_NUM[r.getDate()]} ${FR_MONTH[r.getMonth()]}` : `Kindly reply by the ${EN_ORD[r.getDate()]} of ${EN_MONTH[r.getMonth()]}`;
    }
    // Details card: one line per topic, written "Dress code: Black tie".
    const lines = (f.details || '').split(/\n+/).map((x) => x.trim()).filter(Boolean).slice(0, 3);
    if (lines.length || out.rsvpLine) {
      const sec = lines.map((l) => { const m = l.match(/^([^:]{2,24}):\s*(.+)$/); return m ? [m[1].toUpperCase(), m[2]] : ['', l]; });
      while (sec.length < 3) sec.push(['', '']);
      sec.push(out.rsvpLine ? ['R.S.V.P.', out.rsvpLine] : ['', '']);
      out.details = {};
      sec.forEach(([l, t], i) => { out.details['d' + (i + 1) + 'l'] = l || '\u00a0'; out.details['d' + (i + 1) + 't'] = t || '\u00a0'; });
    }
    out.fr = fr;
    out.both = both;
    return out;
  }

  // Botanical invitations and welcome cards share their wording.
  const fae = (w) => ({
    headTop: w.fr ? 'NOUS NOUS MARIONS' : 'WE ARE GETTING MARRIED',
    name1: w.name1, name2: w.name2, dateLine: w.fr ? w.dateLine : w.dateLineNoComma || w.dateLine,
    yearTime: w.yearWords && (w.timeWords ? `${w.yearWords} · ${w.timeWords.toUpperCase()}` : w.yearWords),
    venueLine: w.venue && (w.town ? `${w.venue} · ${titleTown(w.town)}` : w.venue)
  });
  const welcome = (w, size) => ({
    name1: w.name1, name2: w.name2, dateLine: w.dateNum, initials: w.initialsSpace,
    bigWord: w.fr ? 'Bienvenue' : undefined, bigSize: w.fr ? '76' : String(size),
    toLine: w.fr ? 'AU MARIAGE DE' : undefined,
    welcomeLine: w.fr ? 'Nous sommes si heureux de vous avoir à nos côtés' : undefined
  });

  // Save the dates: names, the date in numbers and words, and the town.
  const std = (w, f) => {
    const out = {
      name1: w.name1, name2: w.name2, dateBig: w.dateNum, dateLine: w.dateLine,
      place: w.town, initials: w.initialsSpace,
      follow: w.fr ? 'INVITATION À SUIVRE' : undefined
    };
    if (f.weddingDate) {
      const d = new Date(f.weddingDate + 'T12:00:00');
      out.postDate = `${d.getDate()} ${roman(d.getMonth() + 1)} ${String(d.getFullYear()).slice(2)}`;
    }
    return out;
  };

  // Which words go where, for each design.
  const MAP = {
    'Champ-Invitation': (w) => ({
      headTop: w.fr ? 'NOUS NOUS MARIONS' : 'WE ARE GETTING MARRIED',
      headSub: w.both ? 'we are getting married' : w.fr ? 'avec nos familles' : 'together with our families',
      name1: w.name1, name2: w.name2, dateLine: w.dateLine, venue: w.venue, town: w.town,
      yearTime: w.yearWords && (w.timeWords ? `${w.yearWords} · ${w.timeWords.toUpperCase()}` : w.yearWords)
    }),
    'Ivoire-Invitation': (w) => ({
      headTop: w.fr ? 'Avec leurs familles' : 'Together with their families',
      headSub: w.fr ? 'VOUS INVITENT À CÉLÉBRER LEUR MARIAGE' : 'INVITE YOU TO CELEBRATE THEIR MARRIAGE',
      name1: w.name1, name2: w.name2, dateLine: w.dateLine, venue: w.venue, town: w.town,
      yearTime: w.yearWords && (w.timeWords ? `${w.yearWords} · ${w.timeWords.toUpperCase()}` : w.yearWords)
    }),
    'Ken-Invitation': (w, f) => ({
      hosts: (f.hosts || '').trim() ? f.hosts.trim().toUpperCase() : undefined,
      name1: w.name1, name2: w.fullName2 || undefined, dateLine: w.dateLineNoComma || w.dateLine,
      yearTime: w.yearWords && (w.timeWords ? `${w.yearWords} ${w.fr ? 'À' : 'AT'} ${w.timeWords.toUpperCase()}` : w.yearWords),
      venue: w.venue && (w.town ? `${w.venue}, ${titleTown(w.town)}` : w.venue),
      reception: w.reception, initials: w.initialsSpace
    }),
    'Suite-Invitation': (w, f) => {
      const hosts = (f.hosts || '').split(/\s+and\s+|\s+et\s+/i).map((x) => x.trim()).filter(Boolean);
      return {
        hostsA: hosts[0], hostsB: hosts[1] || (hosts[0] ? ' ' : undefined),
        name1: w.name1, name2: w.name2, venue: w.venue, timeLine: w.timePhrase,
        dateLine: w.dateLineNoComma || w.dateLine, yearLine: w.yearWords, reception: w.reception, town: w.town
      };
    },
    'Paris-Nouveau': (w) => ({
      headTop: w.fr ? 'NOUS NOUS MARIONS' : 'WE ARE GETTING MARRIED',
      headSub: w.both ? 'We are getting married' : w.fr ? 'Avec nos familles' : 'Together with our families',
      name1: w.name1, name2: w.name2, dateCaps: w.dateCaps, timeLine: w.timePhrase,
      venueLine: w.venue && (w.town ? `${w.venue} · ${titleTown(w.town)}` : w.venue),
      evening: w.fr ? 'Dîner & soirée dansante' : 'Dinner & dancing to follow'
    }),
    'Pin-BelleRose': (w) => ({
      headTop: w.fr ? 'NOUS NOUS MARIONS' : 'WE ARE GETTING MARRIED',
      headSub: w.both ? 'we are getting married' : w.fr ? 'avec nos familles' : 'together with our families',
      name1: w.name1, name2: w.name2, dateCaps: w.dateCaps, timeLine: w.timePhrase,
      venueLine: w.venue && (w.town ? `${w.venue} · ${titleTown(w.town)}` : w.venue),
      evening: w.fr ? 'dîner, champagne & soirée dansante' : 'dinner, champagne & dancing'
    }),
    'C3-Opera': (w) => ({
      andWord: w.fr ? 'et' : '&',
      headA: w.fr ? "L'HONNEUR DE VOTRE PRÉSENCE" : 'THE HONOUR OF YOUR PRESENCE',
      headB: w.fr ? 'EST PRIÉ AU MARIAGE DE' : 'IS REQUESTED AT THE MARRIAGE OF',
      name1: w.name1, name2: w.name2, dateLower: w.dateLower,
      yearTime: w.yearWords && (w.timeWords ? `${w.yearWords} · ${w.timeWords.toUpperCase()}` : w.yearWords),
      venueCaps: w.venue && w.venue.toUpperCase(), town: w.town, initialsSpace: w.initialsSpace
    }),
    'C3-Signature': (w) => ({
      headTop: w.fr ? 'avec leurs familles' : 'together with their families',
      headSub: w.fr ? 'vous invitent à célébrer leur mariage' : 'invite you to celebrate their marriage',
      name1Caps: w.name1 && w.name1.toUpperCase(), name2Caps: w.name2 && w.name2.toUpperCase(), dateNum: w.dateNum,
      venueCaps: w.venue && (w.town ? `${w.venue} · ${w.town}` : w.venue).toUpperCase(), initialsSpace: w.initialsSpace
    }),
    'C3-RoseAntique': (w) => ({
      headTop: w.fr ? 'AVEC JOIE, NOUS VOUS INVITONS' : 'WITH JOY WE INVITE YOU',
      name1: w.name1, name2: w.name2, dateLine: w.dateLine,
      yearTime: w.yearWords && (w.timeWords ? `${w.yearWords} · ${w.timeWords.toUpperCase()}` : w.yearWords),
      venueLine: w.venue && (w.town ? `${w.venue} · ${titleTown(w.town)}` : w.venue), initialsSpace: w.initialsSpace,
      ceremony: w.venue, ceremonyTime: w.timeWords,
      reception: w.reception, receptionTime: w.reception ? (w.fr ? 'à suivre' : 'to follow') : undefined
    }),
    'C3-Sage': (w) => ({
      andWord: w.fr ? 'et' : '&',
      headTop: w.fr ? 'NOUS NOUS MARIONS' : 'WE ARE GETTING MARRIED',
      name1: w.name1, name2: w.name2, dateLine: w.dateLine,
      yearTime: w.yearWords && (w.timeWords ? `${w.yearWords} · ${w.timeWords.toUpperCase()}` : w.yearWords),
      venue: w.venue, town: w.town
    }),
    'Fae-JardinDesFees': (w) => fae(w),
    'Fae-ForetEnchantee': (w) => fae(w),
    'Fae-LysLavande': (w) => fae(w),
    'STD-Champagne': std,
    'STD-ParAvion': std,
    'STD-Bordeaux': std,
    'STD-Riviera': std,
    'STD-Lumieres': std,
    'Mer-RivieraSoir': (w) => fae(w),
    'Mer-CoteAzur': (w) => fae(w),
    'Mer-Lumieres': (w) => fae(w),
    'Mer-VoileBlanche': (w) => fae(w),
    'Welcome-Botanical': (w) => welcome(w, 96),
    'Welcome-Champagne': (w) => welcome(w, 76),
    'Suite-Details': (w) => ({ ...(w.details || {}) }),
    'Ivoire-Details': (w) => ({ ...(w.details || {}) }),
    'Ken-Details': (w) => ({ ...(w.details || {}) }),
    'Champ-RSVP': (w) => ({ rsvpLine: w.rsvpLine }),
    'Manam-I-Arch': (w, f) => ({
      headTop: w.fr ? 'NOUS NOUS MARIONS' : 'WE ARE GETTING MARRIED',
      name1: w.name1, name2: w.name2, dateLine: w.fr ? w.dateLine : w.dateLineNoComma || w.dateLine,
      yearTime: w.yearWords && (w.timeWords ? `${w.yearWords} · ${w.timeWords.toUpperCase()}` : w.yearWords),
      venueLine: w.venue && (w.town ? `${w.venue} · ${titleTown(w.town)}` : w.venue),
      initialsSpace: w.initialsSpace,
      photo: f.photo || undefined, labelDisplay: f.photo ? 'none' : undefined, photoPos: f.photo ? f.photoPos : undefined
    }),
    'Suite-Doily': (w) => ({
      ceremony: w.venue, ceremonyTime: w.timeWords,
      reception: w.reception, receptionTime: w.reception ? (w.fr ? 'à suivre' : 'to follow') : undefined
    }),
    'Champ-Flatlay': (w, f) => ({ ...MAP['Champ-Invitation'](w, f), ...MAP['Champ-Vellum'](w, f), ...MAP['Champ-RSVP'](w, f) }),
    'Ivoire-Flatlay': (w, f) => ({ ...MAP['Ivoire-Invitation'](w, f) }),
    'Ken-Flatlay': (w, f) => ({ ...MAP['Ken-Invitation'](w, f) }),
    'Suite-Flatlay': (w, f) => ({ ...MAP['Suite-Doily'](w, f), ...MAP['Suite-Invitation'](w, f) }),
    'Champ-Vellum': (w) => ({
      initials: w.initialsAmp,
      place: w.year ? `${w.town || 'PARIS'} · ${roman(w.year)}` : undefined
    })
  };

  // The real-paper suites: long words shrink to fit instead of running off the card.
  const fit = (t, base, max) => (t && t.length > max ? String(Math.max(base * 0.6, (base * max) / t.length).toFixed(1)) : undefined);
  const capsDate = (w) => (w.fr ? w.dateLine : w.dateLineNoComma || w.dateLine);
  const rsvpCaps = (w) => { const t = w.rsvpLine && w.rsvpLine.toUpperCase(); return { rsvpCaps: t, rsvpSize: fit(t, 11.5, 30) }; };
  const detailsFit = (w) => {
    const d = { ...(w.details || {}) };
    for (let i = 1; i <= 4; i++) { const t = d['d' + i + 't']; if (t && t !== '\u00a0') d['d' + i + 's'] = fit(t, 17, 36); }
    return d;
  };
  const romanDate = (f) => {
    if (!f.weddingDate) return {};
    const d = new Date(f.weddingDate + 'T12:00:00');
    return { dateRoman: `${d.getDate()} · ${roman(d.getMonth() + 1)}`, yearRoman: roman(d.getFullYear()) };
  };
  // The salon suites (Montvallon, Ondine, Riva, Les Cygnes, Le Cygne): the same words, laid out each its own way.
  const splitIni = (t) => { const p = (t || '').split(/[\s&.,·]+/).filter(Boolean); return p.length > 1 ? p : (p[0] || '').length === 2 ? [...p[0]] : p; };
  function salon(w, f) {
    const dc = capsDate(w) && capsDate(w).toUpperCase();
    const yt = w.yearWords && (w.timeWords ? `${w.yearWords} · ${w.fr ? 'À' : 'AT'} ${w.timeWords.toUpperCase()}` : w.yearWords);
    const ini = splitIni(w.initialsSpace);
    const out = {
      headTop: w.fr ? 'AVEC LEURS FAMILLES' : undefined, request: w.fr ? 'vous prient d’assister à leur mariage' : undefined,
      name1: w.name1, name2: w.name2, name1Size: fit(w.name1, 72, 9), name2Size: fit(w.name2, 72, 9),
      dateCaps: dc, dateSize: fit(dc, 11.4, 34), yearTime: yt, yearSize: fit(yt, 9.6, 50),
      venue: w.venue, venueSize: fit(w.venue, 22, 30), town: w.town,
      evening: w.reception ? (w.fr ? `puis à ${w.reception}` : `and afterwards at ${w.reception}`) : w.fr ? 'dîner & soirée dansante' : undefined,
      i1: ini[0] || undefined, i2: ini[1] || undefined, initials: w.initialsSpace
    };
    return out;
  }
  Object.assign(MAP, {
    'Montvallon-Invitation': (w, f) => { const o = salon(w, f); const a = w.name1 && w.name1.toUpperCase(), b = w.name2 && w.name2.toUpperCase();
      return { ...o, name1Caps: a, name2Caps: b, name1CapsSize: fit(a, 34, 9), name2CapsSize: fit(b, 34, 9), andWord: w.fr ? 'et' : undefined, inviteLine: w.fr ? 'vous invitent à leur mariage' : undefined }; },
    'Ondine-Invitation': (w, f) => salon(w, f),
    'Riva-Invitation': (w, f) => { const o = salon(w, f); return { ...o, kicker: w.fr ? 'NOUS NOUS MARIONS' : undefined, name1Size: fit(w.name1, 88, 8), name2Size: fit(w.name2, 88, 8), dateLine: w.dateLine, dateLineSize: fit(w.dateLine, 20, 36), yearWords: w.yearWords, timeCaps: w.timeWords && `${w.fr ? 'À' : 'AT'} ${w.timeWords.toUpperCase()}`, venueSize: fit(w.venue, 24, 28) }; },
    'Cygnes-Invitation': (w, f) => { const o = salon(w, f); const d = w.dateCaps || o.dateCaps;
      return { ...o, name1Size: fit(w.name1, 64, 10), name2Size: fit(w.name2, 64, 10), request: w.fr ? 'avec leurs familles, vous invitent à leur mariage' : undefined, dateCaps: d, dateSize: fit(d, 11, 38), venueSize: fit(w.venue, 21, 30) }; },
    'Cygne-Invitation': (w, f) => { const o = salon(w, f); const d = w.dateCaps || o.dateCaps; return { ...o, dateCaps: d, dateSize: fit(d, 11, 38), name1Size: fit(w.name1, 62, 10), name2Size: fit(w.name2, 62, 10), venueSize: fit(w.venue, 19, 32), evening: w.timeWords ? (w.fr ? `à ${w.timeWords}` : `at ${w.timeWords}`) : undefined }; }
  });
  MAP['Salon-Invitation'] = (w, f) => { const o = MAP['Montvallon-Invitation'](w, f); const t = w.timeWords && w.timeWords.toUpperCase();
    const d = w.dateCaps && (t ? `${w.dateCaps} · ${t}` : w.dateCaps);
    const ev = w.reception ? (w.fr ? `PUIS À ${w.reception}` : `AND AFTERWARDS AT ${w.reception}`).toUpperCase() : w.fr ? 'DÎNER & SOIRÉE DANSANTE' : undefined;
    return { ...o, name1CapsSize: fit(o.name1Caps, 46, 10), name2CapsSize: fit(o.name2Caps, 46, 10), andWord: w.fr ? 'et' : undefined, dateCaps: d, dateSize: fit(d, 10.8, 42), venueSize: fit(w.venue, 21, 30), evCaps: ev,
      request: w.fr ? 'vous prient d’assister à leur mariage' : undefined }; };
  // Glicine, Vigna, Zagara, Hollis: blank venue/town lines stay blank instead of showing the sample place.
  const place = (w) => (w.name1 || w.venue ? { venue: w.venue || '\u00a0', town: w.venue ? (w.town || '\u00a0') : '\u00a0' } : {});
  for (const n of ['Glicine', 'Vigna', 'Zagara']) {
    MAP[n + '-Invitation'] = (w, f) => { const o = salon(w, f);
      return { ...o, ...place(w), name1Size: fit(w.name1, 62, 9), name2Size: fit(w.name2, 62, 9), venueSize: fit(w.venue, 22, 30), andWord: w.fr ? 'et' : undefined,
        evening: w.reception ? o.evening : w.fr ? 'dîner & soirée dansante' : (w.name1 ? 'dinner and dancing to follow' : undefined) }; };
  }
  MAP['Hollis-Invitation'] = (w, f) => { const o = salon(w, f); const hosts = (f.hosts || '').trim();
    const ini = splitIni(w.initialsSpace);
    return { ...o, ...place(w), ...romanDate(f), name1Size: fit(w.name1, 58, 9), name2Size: fit(w.name2, 58, 9), venueSize: fit(w.venue, 22, 30), i1: ini[0] || undefined, i2: ini[1] || undefined,
      headTop: hosts ? hosts.toUpperCase() : w.name1 ? (w.fr ? 'AVEC LEURS FAMILLES' : 'TOGETHER WITH THEIR FAMILIES') : undefined,
      request1: !w.name1 && !hosts ? undefined : hosts ? (w.fr ? 'ont l’honneur de vous inviter' : 'request the pleasure of your company') : (w.fr ? 'vous invitent à célébrer' : 'invite you to celebrate'),
      request2: !w.name1 && !hosts ? undefined : hosts ? (w.fr ? 'au mariage de' : 'at the marriage of') : (w.fr ? 'le mariage de' : 'the marriage of'),
      andWord: w.name1 ? (w.fr ? 'et' : 'and') : undefined,
      evening: w.reception ? o.evening : w.name1 ? '\u00a0' : undefined,
      town: w.reception ? (w.fr ? 'RÉCEPTION À SUIVRE' : 'RECEPTION TO FOLLOW') : (w.town || (w.name1 ? '\u00a0' : undefined)) }; };
  MAP['Hollis-Details'] = (w) => { const ini = splitIni(w.initialsSpace); return { ...detailsFit(w), i1: ini[0] || undefined, i2: ini[1] || undefined }; };
  for (const n of ['Glicine', 'Vigna', 'Zagara', 'Hollis']) {
    if (!MAP[n + '-Details']) MAP[n + '-Details'] = (w) => detailsFit(w);
    MAP[n + '-RSVP'] = (w) => rsvpCaps(w);
    MAP[n + '-Flatlay'] = (w, f) => ({ ...MAP[n + '-Details'](w, f), ...MAP[n + '-RSVP'](w, f), ...MAP[n + '-Invitation'](w, f), initials: w.initialsSpace });
  }
  for (const n of ['Montvallon', 'Ondine', 'Riva', 'Cygnes', 'Cygne', 'Salon']) {
    MAP[n + '-Details'] = (w) => ({ ...detailsFit(w), ...(n === 'Ondine' ? { i1: splitIni(w.initialsSpace)[0], i2: splitIni(w.initialsSpace)[1] } : {}) });
    MAP[n + '-RSVP'] = (w) => rsvpCaps(w);
    MAP[n + '-Flatlay'] = (w, f) => ({ ...MAP[n + '-Details'](w, f), ...MAP[n + '-RSVP'](w, f), ...MAP[n + '-Invitation'](w, f), initials: w.initialsSpace });
  }

  // The dress code card: the code the couple chose, their colours, and what to avoid.
  function attireProps(w, f) {
    const A = window.AttireArt;
    if (!A) return {};
    const out = {};
    const code = A.CODES[f.attireCode] ? f.attireCode : 'blacktie';
    const c = A.CODES[code];
    out.showBlacktie = code === 'blacktie' ? 'inline' : 'none'; out.showFormal = code === 'formal' ? 'inline' : 'none';
    out.showCocktail = code === 'cocktail' ? 'inline' : 'none'; out.showGarden = code === 'garden' ? 'inline' : 'none';
    out.codeName = (w.fr ? c.fr : c.en).toUpperCase();
    out.codeLine = w.fr ? c.lineFr : c.lineEn;
    out.codeLineSize = fit(out.codeLine, 16, 50);
    if (w.fr) { out.kicker = 'LA TENUE'; out.title = 'Dress code'; }
    const ids = String(f.attireColours || '').split(',').map((x) => x.trim()).filter((x) => A.colourOf(x)).slice(0, 6);
    if (ids.length) {
      const hex = ids.map(A.colourOf);
      for (let i = 0; i < 4; i++) out['f' + (i + 1)] = hex[i % hex.length];
      const step = 36, x0 = 250 - ((ids.length - 1) * step) / 2;
      for (let i = 0; i < 6; i++) {
        out['c' + (i + 1)] = hex[i] || hex[0];
        out['s' + (i + 1) + 'x'] = String(x0 + i * step);
        out['s' + (i + 1) + 'd'] = i < ids.length ? 'inline' : 'none';
      }
      const names = ids.map((id, i) => (i ? A.nameOf(id).toLowerCase() : A.nameOf(id)));
      out.paletteLine = names.length > 1 ? names.slice(0, -1).join(', ') + (w.fr ? ' & ' : ' & ') + names[names.length - 1] : names[0];
      out.paletteSize = fit(out.paletteLine, 15, 56);
    }
    if (f.attireAvoid !== undefined) {
      const av = String(f.attireAvoid).trim();
      out.avoidLine = av ? ((w.fr ? 'Merci d’éviter ' : 'Kindly avoid ') + av).toUpperCase() : ' ';
      out.avoidSize = fit(out.avoidLine, 11, 44);
    }
    if (f.attireNote !== undefined) {
      const nt = String(f.attireNote).trim();
      out.noteLine = nt || ' ';
      out.noteSize = fit(nt, 14, 58);
    }
    return out;
  }
  MAP['Attire-Card'] = (w, f) => attireProps(w, f);

  // A note for every guest. f._i picks the guest; f._blank leaves the words off (for notes written by hand).
  const initialsOf = (w) => (w.initialsSpace ? w.initialsSpace : undefined);
  const wrap = (text, max) => { const out = []; let cur = ''; for (const word of String(text).split(/\s+/)) { if ((cur + ' ' + word).trim().length > max && cur) { out.push(cur); cur = word; } else cur = (cur + ' ' + word).trim(); } if (cur) out.push(cur); return out; };
  MAP['Note-Card'] = (w, f) => {
    const out = { initials: initialsOf(w), names: couple(w), signOff: w.fr ? 'Avec tout notre amour,' : undefined, textShow: f._blank ? 'none' : 'inline' };
    const list = window.Guests ? window.Guests.notes(f.noteList) : [];
    const g = list.length ? list[Math.max(0, Math.min(list.length - 1, Number(f._i) || 0))] : null;
    if (g) { out.guest = (w.fr ? 'Chère ' : 'Dear ') + g.name + ','; out.guestSize = fit(out.guest, 40, 22); }
    const text = (g && g.text) || String(f.noteMessage || '').trim();
    if (text) {
      let lines = [], size = 25;
      for (const [s, max] of [[25, 30], [22, 35], [19.5, 40], [17.5, 46]]) { lines = wrap(text, max); size = s; if (lines.length <= 4) break; }
      lines = lines.slice(0, 4);
      const pad = Math.floor((4 - lines.length) / 2);
      for (let i = 0; i < 4; i++) out['m' + (i + 1)] = lines[i - pad] || ' ';
      out.mSize = String(size);
    }
    return out;
  };
  // The Wish Library. Four prompts, one per printed card design.
  const PROMPTS = { en: ['My wish for you…', 'My advice for your first year', 'Open on your first anniversary', 'A memory of today'], fr: ['Mon vœu pour vous…', 'Un conseil pour votre première année', 'À ouvrir pour votre premier anniversaire', 'Un souvenir de ce jour'] };
  const yearOf = (f) => (f.weddingDate ? new Date(f.weddingDate + 'T12:00:00').getFullYear() : null);
  // The wedding party portrait: the couple, their bridesmaids and groomsmen in the chosen colours, each name beneath.
  const xmlEsc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const SUITS = { charcoal: '#2F3139', navy: '#25304A', ivory: '#EDE6D6', sand: '#CDBB9C', sage: '#A9B596', olive: '#6E7A50', bordeaux: '#5A1E29', taupe: '#A99A82' };
  function partyFrom(f) {
    const maids = [], men = [];
    const lines = String(f.partyList || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 12);
    lines.forEach((l, i) => {
      const m = l.match(/^(.*?)(?:\s+[-–—]\s+|\s*,\s*|\t)(.+)$/), name = (m ? m[1] : l).slice(0, 24), role = (m ? m[2] : '').slice(0, 26);
      const him = /\b(best ?man|groomsm[ae]n|usher|page|brother of the groom|man of hono(u)?r|témoin|garçon)\b/i.test(role), her = /\b(maid|bridesmaid|matron|flower girl|demoiselle|sister of the bride|témoin de la mariée)\b/i.test(role);
      ((him && !her) || (!him && !her && i % 2) ? men : maids).push({ name, role });
    });
    if (!lines.length) { for (let i = 0; i < Math.max(0, Math.min(6, parseInt(f.maidsCount, 10) || 3)); i++) maids.push({ name: '', role: '' }); for (let i = 0; i < Math.max(0, Math.min(6, parseInt(f.menCount, 10) || 3)); i++) men.push({ name: '', role: '' }); }
    return { maids: maids.slice(0, 6), men: men.slice(0, 6) };
  }
  MAP['Party-Portrait'] = (w, f) => {
    const AA = window.AttireArt;
    if (!AA) return {};
    const ids = String(f.attireColours || '').split(',').filter((x) => AA.colourOf(x)).slice(0, 5);
    const cols = ids.length ? ids : ['sage', 'olive', 'champagne', 'gold'];
    const { maids, men } = partyFrom(f);
    const p = AA.party({ colours: cols.map(AA.colourOf), maids: maids.length, men: men.length, groomSuit: SUITS[f.groomSuit] || SUITS.charcoal });
    // names: the first bridesmaid listed stands next to the bride, the first groomsman next to the groom
    const label = [];
    let mi = maids.length - 1, gi = 0;
    p.people.forEach((pp) => {
      let who;
      if (pp.bride) who = { name: w.name1 || '', role: '' };
      else if (pp.kind === 'w') who = maids[mi--];
      else if (pp.x === 50) who = { name: w.name2 || '', role: '' };
      else who = men[gi++];
      if (who && who.name) label.push(`<text x="${pp.x + (pp.kind === 'w' ? -2 : 2)}" y="316" text-anchor="middle" font-family="'Cormorant Garamond',serif" font-size="10.5" font-weight="600" fill="#4A1C24">${xmlEsc(who.name)}</text>` + (who.role ? `<text x="${pp.x + (pp.kind === 'w' ? -2 : 2)}" y="327" text-anchor="middle" font-family="'Cormorant Garamond',serif" font-size="7.6" font-style="italic" fill="#6b4540">${xmlEsc(who.role)}</text>` : ''));
    });
    const partyRaw = `<svg x="22" y="168" width="456" height="350" viewBox="${p.left} -10 ${p.width} 344" preserveAspectRatio="xMidYMax meet"><defs>${AA.defs()}</defs>${p.svg}${label.join('')}</svg>`;
    const step = cols.length > 4 ? 76 : 88, x0 = 250 - ((cols.length - 1) * step) / 2;
    const swatchRaw = cols.map((id, i) => `<circle cx="${x0 + i * step}" cy="552" r="15" fill="${AA.colourOf(id)}" stroke="#4A1C24" stroke-opacity=".3" stroke-width=".8"/><text x="${x0 + i * step}" y="584" text-anchor="middle" font-family="'Cormorant SC',serif" font-size="7.4" font-weight="600" letter-spacing=".8" fill="#4A1C24">${xmlEsc(AA.nameOf(id).toUpperCase())}</text>`).join('');
    return { names: couple(w), dateCaps: dayLine(w, f), partyRaw, swatchRaw };
  };
  MAP['Wish-Card'] = (w, f) => {
    const y = yearOf(f), p = PROMPTS[w.fr ? 'fr' : 'en'];
    return { prompt: p[(Number(f._i) || 0) % 4], cardTag: w.initialsSpace && y ? `${w.initialsSpace.replace(' ', ' & ')} · ${roman(y)}` : undefined };
  };
  MAP['Wish-Sign'] = (w, f) => {
    const out = { ofNames: couple(w) && (w.fr ? 'de ' : 'of ') + couple(w), dateCaps: dayLine(w, f) };
    if (w.fr) Object.assign(out, { step1: 'prenez une carte', step2: 'écrivez un vœu', step3: 'rangez-le dans le tiroir', shy: 'Loin d’ici, ou un peu timide ?', scan: 'SCANNEZ POUR LAISSER UN VŒU' });
    const url = f.wishUrl || (typeof location !== 'undefined' && /^https?:/.test(location.protocol) ? location.origin + '/wishes.html?demo' : '');
    if (url && window.QR) { const q = window.QR.make(url); out.qrPath = q.d; out.qrScale = (96 / q.size).toFixed(3); }
    return out;
  };
  // Six divider cards with tabs at the left, middle and right, so all six can be read standing in a box.
  const DIVIDERS = { en: [['WISHES', 'Wishes', 'for the years ahead'], ['ADVICE', 'Advice', 'from those who know'], ['MEMORIES', 'Memories', 'of this day'], ['FOR YEAR ONE', 'For year one', 'read on your first anniversary'], ['HARD DAYS', 'For hard days', 'open when you need it'], ['OPEN IN', 'Open in ten years', 'ten years from today']],
    fr: [['VŒUX', 'Vœux', 'pour les années à venir'], ['CONSEILS', 'Conseils', 'de ceux qui savent'], ['SOUVENIRS', 'Souvenirs', 'de ce jour'], ['PREMIÈRE ANNÉE', 'Première année', 'à lire pour votre anniversaire'], ['JOURS DIFFICILES', 'Jours difficiles', 'à ouvrir quand il le faut'], ['À OUVRIR EN', 'Dans dix ans', 'à ouvrir dans dix ans']] };
  MAP['Wish-Dividers'] = (w, f) => {
    const i = Math.max(0, Math.min(5, Number(f._i) || 0)), d = DIVIDERS[w.fr ? 'fr' : 'en'][i], y = yearOf(f), x = [28, 180, 332][i % 3];
    return { tab: i === 5 && y ? `${d[0]} ${y + 10}` : i === 5 ? (w.fr ? 'DANS DIX ANS' : 'IN TEN YEARS') : d[0], title: d[1], sub: d[2], tx0: String(x), tx1: String(x + 14), tx2: String(x + 126), tx3: String(x + 140), tcx: String(x + 70), tag: w.initialsSpace && y ? `${w.initialsSpace.replace(' ', ' & ')} · ${roman(y)}` : undefined };
  };

  // Wedding-day pieces. f._i picks which guest, table or envelope to draw (the print files draw each one).
  const dayLine = (w, f) => {
    if (!f.weddingDate) return undefined;
    const d = new Date(f.weddingDate + 'T12:00:00');
    return (w.fr ? `LE ${d.getDate() === 1 ? 'PREMIER' : FR_NUM[d.getDate()].toUpperCase()} ${FR_MONTH[d.getMonth()].toUpperCase()}` : `THE ${EN_ORD[d.getDate()].toUpperCase()} OF ${EN_MONTH[d.getMonth()].toUpperCase()}`) + ' · ' + roman(d.getFullYear());
  };
  const coupleCaps = (w) => (w.name1 && w.name2 ? `${w.name1} & ${w.name2}`.toUpperCase() : undefined);
  const couple = (w) => (w.name1 && w.name2 ? `${w.name1} & ${w.name2}` : undefined);
  const split2 = (t, max) => {
    if (!t || t.length <= max) return [t || '', ' '];
    let i = t.lastIndexOf(' ', Math.ceil(t.length / 2) + 6);
    if (i < 8) i = t.indexOf(' ', Math.floor(t.length / 2));
    return i > 0 ? [t.slice(0, i), t.slice(i + 1)] : [t, ' '];
  };
  const G = () => window.Guests;
  const pickI = (f, n) => Math.max(0, Math.min(n - 1, Number(f._i) || 0));
  MAP['Day-Menu'] = (w, f) => {
    const out = { namesCaps: coupleCaps(w), dateCaps: dayLine(w, f) };
    if (!G()) return out;
    const m = G().menu(f.menu);
    if (!m.length) return out;
    const step = Math.min(118, 470 / m.length), top = 290 + (470 - step * m.length) / 2 + (step - 70) / 2;
    for (let i = 0; i < 6; i++) {
      const c = m[i], k = 'm' + (i + 1);
      out[k + 'd'] = c ? 'inline' : 'none';
      if (!c) continue;
      const [a, b] = split2(c.dish, 30);
      Object.assign(out, { [k + 'y']: String(Math.round(top + i * step)), [k + 'c']: (c.course || ' ').toUpperCase(), [k + 'a']: a, [k + 'b']: b, [k + 's']: fit(a.length > b.length ? a : b, 18, 32) || '18' });
    }
    return out;
  };
  MAP['Day-Table'] = (w, f) => {
    const out = { names: couple(w), dateCaps: dayLine(w, f), tableKicker: w.fr ? 'TABLE' : undefined };
    if (!G()) return out;
    const t = G().tableNames(f);
    if (t.length) { const word = G().tableWord(t[pickI(f, t.length)], w.fr); out.tableWord = word; out.tableSize = fit(word, 120, 6); }
    return out;
  };
  MAP['Day-Place'] = (w, f) => {
    if (!G()) return {};
    const gl = G().list(f.guestList);
    if (!gl.length) return {};
    const g = gl[pickI(f, gl.length)];
    return { guest: g.name, guestSize: fit(g.name, 42, 14), tableLine: g.table ? `TABLE ${G().tableWord(g.table, w.fr).toUpperCase()}` : ' ' };
  };
  MAP['Day-Seating'] = (w, f) => {
    const out = { namesCaps: coupleCaps(w), dateCaps: dayLine(w, f), title: w.fr ? 'Votre place' : undefined };
    if (!G()) return out;
    const tb = G().tables(G().list(f.guestList));
    if (!tb.length) return out;
    for (let i = 0; i < 12; i++) {
      const t = tb[i], k = 't' + (i + 1);
      out[k + 'd'] = t ? 'inline' : 'none';
      if (!t) continue;
      out[k + 'h'] = `TABLE ${G().tableWord(t.name, w.fr).toUpperCase()}`;
      const longest = t.guests.reduce((a, b) => (b.length > a.length ? b : a), '');
      out[k + 's'] = fit(longest, 11.5, 28) || '11.5';
      for (let j = 0; j < 12; j++) out[k + 'n' + (j + 1)] = t.guests[j] ? (j === 11 && t.guests.length > 12 ? `and ${t.guests.length - 11} more` : t.guests[j]) : ' ';
    }
    return out;
  };
  MAP['Envelope-Address'] = (w, f) => {
    if (!G()) return {};
    const list = G().addresses(f.addresses);
    if (!list.length) return {};
    const a = list[pickI(f, list.length)];
    const out = { guest: a.name, guestSize: fit(a.name, 46, 24) };
    for (let i = 0; i < 4; i++) out['a' + (i + 1)] = a.lines[i] || ' ';
    return out;
  };

  Object.assign(MAP, {
    'Hartwell-Invitation': (w) => {
      const dc = capsDate(w) && capsDate(w).toUpperCase();
      const yt = w.yearWords && (w.timeWords ? `${w.yearWords} · ${w.fr ? 'À' : 'AT'} ${w.timeWords.toUpperCase()}` : w.yearWords);
      const rec = w.reception ? (w.fr ? `puis à ${w.reception}` : `and afterwards at ${w.reception}`) : w.venue ? ' ' : undefined;
      return {
        headTop: w.fr ? 'AVEC LEURS FAMILLES' : undefined, andWord: w.fr ? 'et' : undefined,
        reqA: w.fr ? 'vous prient de leur faire l’honneur' : undefined, reqB: w.fr ? 'd’assister à leur mariage' : undefined,
        name1: w.name1, name2: w.name2, name1Size: fit(w.name1, 74, 9), name2Size: fit(w.name2, 74, 9), initialsSpace: w.initialsSpace,
        dateCaps: dc, dateSize: fit(dc, 13.5, 32), yearTime: yt, yearSize: fit(yt, 10.5, 50),
        venue: w.venue, venueSize: fit(w.venue, 17, 42), reception: rec, receptionSize: fit(rec, 17, 42), town: w.town
      };
    },
    'Hartwell-Details': (w) => detailsFit(w),
    'Hartwell-RSVP': (w) => rsvpCaps(w),
    'Oliveraie-Invitation': (w) => ({
      headTop: w.fr ? 'NOUS NOUS MARIONS' : undefined,
      name1: w.name1, name2: w.name2, name1Size: fit(w.name1, 88, 8), name2Size: fit(w.name2, 88, 8),
      dateLine: w.dateLine, dateSize: fit(w.dateLine, 20, 36), yearWords: w.yearWords,
      timeCaps: w.timeWords && `${w.fr ? 'À' : 'AT'} ${w.timeWords.toUpperCase()}`,
      venue: w.venue, venueSize: fit(w.venue, 22, 32), town: w.town, evening: w.fr ? 'dîner & soirée dansante' : undefined
    }),
    'Oliveraie-Details': (w) => detailsFit(w),
    'Oliveraie-RSVP': (w) => rsvpCaps(w),
    'Valmont-Invitation': (w) => {
      const dc = capsDate(w) && (w.timeWords ? `${capsDate(w)} · ${w.fr ? 'à' : 'at'} ${w.timeWords}` : capsDate(w)).toUpperCase();
      const rec = w.reception ? (w.fr ? `puis dîner et soirée dansante à ${w.reception}` : `and afterwards for dinner and dancing at ${w.reception}`) : w.venue ? ' ' : undefined;
      return {
        headTop: w.fr ? 'AVEC LEURS FAMILLES' : undefined,
        request: w.fr ? 'vous prient d’assister à leur mariage' : undefined,
        name1: w.name1, name2: w.name2, name1Size: fit(w.name1, 82, 9), name2Size: fit(w.name2, 82, 9),
        dateCaps: dc, dateSize: fit(dc, 11, 42), venue: w.venue, venueSize: fit(w.venue, 21, 34),
        reception: rec, receptionSize: fit(rec, 15.5, 52), town: w.town
      };
    },
    'Valmont-Vellum': (w, f) => romanDate(f),
    'Valmont-Details': (w) => detailsFit(w),
    'Valmont-RSVP': (w) => rsvpCaps(w),
    'Hartwell-Flatlay': (w, f) => ({ ...MAP['Hartwell-Details'](w, f), ...MAP['Hartwell-RSVP'](w, f), ...MAP['Hartwell-Invitation'](w, f) }),
    'Oliveraie-Flatlay': (w, f) => ({ ...MAP['Oliveraie-Details'](w, f), ...MAP['Oliveraie-RSVP'](w, f), ...MAP['Oliveraie-Invitation'](w, f), initials: w.initialsSpace }),
    'Valmont-Flatlay': (w, f) => ({ ...MAP['Valmont-Details'](w, f), ...MAP['Valmont-RSVP'](w, f), ...MAP['Valmont-Vellum'](w, f), ...MAP['Valmont-Invitation'](w, f), initials: w.initialsSpace })
  });

  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // Facts that must come from the couple. If one is left empty, the card would keep the sample one ("at two o'clock").
  // word in the design -> field on the order page. Wording ("together with their families") may stay as it is.
  const ASK = {
    town: 'town', place: 'town', timeLine: 'weddingTime', timeCaps: 'weddingTime', ceremonyTime: 'weddingTime',
    reception: 'reception', hosts: 'hosts', hostsA: 'hosts', d1t: 'details', rsvpLine: 'rsvpBy', rsvpCaps: 'rsvpBy'
  };
  const ASK_IN = {
    'Cygne-Invitation': { evening: 'weddingTime' }, 'Day-Place': { guest: 'guestList' }, 'Day-Table': { tableWord: 'guestList' }, 'Day-Seating': { t1n1: 'guestList' },
    'Day-Menu': { m1a: 'menu' }, 'Envelope-Address': { guest: 'addresses' }, 'Note-Card': { guest: 'noteList', m1: 'noteMessage' }
  };
  const FIELD_NAMES = { town: 'the town, after the ceremony venue and a comma (Hotel Emerald, Prizren)', weddingTime: 'the time', reception: 'the reception venue', hosts: 'the hosts', details: 'the details for guests',
    rsvpBy: 'the R.S.V.P. date', guestList: 'the guest list, with every table (Marie Laurent - 1)', menu: 'the menu', addresses: 'the addresses', noteList: 'who gets a note', noteMessage: 'your message' };

  window.Preview = {
    // Which fields this card still needs, so that nothing of the sample is ever printed. Used by the page and by the server.
    asks(name, template, form) {
      if (!MAP[name]) return [];
      const w = words(form), got = MAP[name](w, form), out = new Set();
      for (const [k, field] of Object.entries({ ...ASK, ...(ASK_IN[name] || {}) })) {
        if (new RegExp('\\{\\{\\s*' + k + '\\s*\\}\\}').test(template) && (got[k] === undefined || got[k] === null || got[k] === '')) out.add(field);
      }
      if (name === 'Champ-Vellum' && !w.town) out.add('town');
      return [...out];
    },
    askText: (fields) => 'Your cards would still show our sample text. Please fill in ' + fields.map((f) => FIELD_NAMES[f] || f).join('; ') + ', or untick the card that shows it.',
    draw(liveEl, form, colours) {
      const name = liveEl.dataset.live;
      const tpl = liveEl.querySelector('template');
      const defaults = JSON.parse(liveEl.querySelector('script[type="application/json"]').textContent);
      const custom = MAP[name] ? MAP[name](words(form), form) : {};
      const vals = { ...defaults, ...(colours || {}) };
      for (const [k, v] of Object.entries(custom)) if (v !== undefined && v !== null && v !== '') vals[k] = v;
      // keys ending in Raw are drawings our own code made (names inside them are escaped there); everything else is escaped here
      liveEl.querySelector('.art-inner').innerHTML = tpl.innerHTML.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => (/Raw$/.test(k) && custom[k] ? custom[k] : esc(vals[k] ?? '')));
    }
  };
})();
