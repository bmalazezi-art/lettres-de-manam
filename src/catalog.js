// The suites, their colourways and pieces. Used by the order page.
window.CATALOG = {
  jardin: {
    name: 'Jardin des Fées',
    page: 'suite-jardin-des-fees.html',
    colours: { sage: 'Sage & Moss', eucalyptus: 'Eucalyptus & Slate', golden: 'Golden Hour' },
    pieces: { invitation: 'Invitation with fern wreath', details: 'Details card', doily: 'Locations doily', welcome: 'Welcome card (one per guest)' }
  },
  foret: {
    name: 'La Forêt Enchantée',
    page: 'suite-foret-enchantee.html',
    colours: { forest: 'Forest & Gold', moonlight: 'Moonlight Mist', dusk: 'Autumn Dusk' },
    pieces: { invitation: 'Invitation, arch window', details: 'Details card', doily: 'Locations doily', seal: 'Moss wax seal & silk ribbon', welcome: 'Welcome card (one per guest)' }
  },
  lys: {
    name: 'Lys & Lavande',
    page: 'suite-lys-lavande.html',
    colours: { lavender: 'Lavender & Sage', blue: 'Blue Wisteria', ivory: 'Ivory Wisteria' },
    pieces: { invitation: 'Invitation with wisteria', details: 'Details card', doily: 'Locations doily', pearls: 'Pearl strand detail', welcome: 'Welcome card (one per guest)' }
  },
  savedate: {
    name: 'Save the Dates',
    page: 'save-the-dates.html',
    // The pieces are alternative designs: customers usually choose one. Counted per card.
    cards: true,
    colours: { bordeaux: 'Bordeaux', navy: 'Navy', olive: 'Olive' },
    pieces: { std_arch: 'Save the date · Champagne arch & wax seal', std_avion: 'Save the date · Par avion postcard', std_gold: 'Save the date · Gold corners', std_riviera: 'Save the date · Riviera sunset', std_lumieres: 'Save the date · Lumières' }
  },
  lettre: {
    name: 'Digital Letters',
    page: 'digital-letters.html',
    // A wedding invitation that opens on the phone. Digital only; customers choose one design.
    cards: true,
    digitalOnly: true,
    colours: { own: 'As shown' },
    pieces: { l_bordeaux: 'La Lettre Bordeaux', l_olive: 'La Lettre Olive', l_avion: 'La Lettre Par Avion', l_riviera: 'La Lettre Riviera', l_post: 'The Wedding Post', l_postbordeaux: 'The Wedding Post · Bordeaux', l_gazette: 'La Gazette du Mariage' }
  },
  riviera: {
    name: 'Riviera Soir',
    page: 'suite-riviera-soir.html',
    colours: { sunset: 'Sunset & Navy' },
    pieces: { invitation: 'Invitation, sunset terrace', details: 'Details card', doily: 'Locations doily', welcome: 'Welcome card (one per guest)' }
  },
  cotedazur: {
    name: "Côte d'Azur",
    page: 'suite-cote-dazur.html',
    colours: { navy: 'Ivory & Navy', bordeaux: 'Ivory & Bordeaux', olive: 'Ivory & Olive' },
    pieces: { invitation: 'Invitation with sunset arch', details: 'Details card', doily: 'Locations doily', welcome: 'Welcome card (one per guest)' }
  },
  lumieres: {
    name: 'Lumières',
    page: 'suite-lumieres.html',
    colours: { dusk: 'Dusk Blue & Gold' },
    pieces: { invitation: 'Invitation, lights, roses & candles', details: 'Details card', doily: 'Locations doily', welcome: 'Welcome card (one per guest)' }
  },
  voile: {
    name: 'Voile Blanche',
    page: 'suite-voile-blanche.html',
    colours: { navy: 'Ivory & Navy', bordeaux: 'Ivory & Bordeaux', olive: 'Ivory & Olive' },
    pieces: { invitation: 'Invitation with chiffon drapes', details: 'Details card', doily: 'Locations doily', welcome: 'Welcome card (one per guest)' }
  },
  manam: {
    name: 'MANAM',
    page: 'suite-manam.html',
    photo: true,
    colours: { bordeaux: 'Champagne & Bordeaux', espresso: 'Champagne & Espresso', navy: 'Champagne & Navy' },
    pieces: { invitation: 'Invitation with your photo', vellum: 'Vellum veil, silk ribbon & pearls', details: 'Details card', doily: 'Locations doily', seal: 'Bordeaux wax seal', welcome: 'Welcome card (one per guest)' }
  },
  opera: {
    name: 'Opéra',
    page: 'suite-opera.html',
    colours: { bordeaux: 'Bordeaux & Gold' },
    pieces: { invitation: 'Invitation', details: 'Details card', doily: 'Locations doily', seal: 'Wax seal & velvet ribbon', welcome: 'Welcome card (one per guest)' }
  },
  signature: {
    name: 'Signature',
    page: 'suite-signature.html',
    colours: { gold: 'Ivory & Gold', bordeaux: 'Ivory & Bordeaux', navy: 'Ivory & Navy' },
    pieces: { invitation: 'Invitation', details: 'Details card', doily: 'Locations doily', seal: 'Wax seal & silk ribbon', welcome: 'Welcome card (one per guest)' }
  },
  roseantique: {
    name: 'Rose Antique',
    page: 'suite-rose-antique.html',
    colours: { rose: 'Dusty Rose & Bordeaux', ivory: 'Ivory & Champagne', sand: 'Sand & Taupe' },
    pieces: { invitation: 'Invitation', details: 'Details card', doily: 'Locations doily', pearls: 'Pearl strand detail', seal: 'Wax seal & chiffon ribbon', welcome: 'Welcome card (one per guest)' }
  },
  sage: {
    name: 'Château Sage',
    page: 'suite-chateau-sage.html',
    colours: { sage: 'Sage & Olive', sand: 'Sand & Taupe', rose: 'Rose & Bordeaux' },
    pieces: { invitation: 'Invitation, layered', details: 'Details card', doily: 'Locations doily', pearls: 'Pearl cluster & chiffon ribbon', welcome: 'Welcome card (one per guest)' }
  },
  champagne: {
    name: 'Champagne & Bordeaux',
    page: 'suite-champagne.html',
    colours: { bordeaux: 'Champagne & Bordeaux', taupe: 'Ivory & Taupe', olive: 'Champagne & Olive' },
    pieces: { invitation: 'Invitation', vellum: 'Vellum overlay', rsvp: 'R.S.V.P. card', doily: 'Locations doily', seal: 'Wax seal & velvet ribbon', welcome: 'Welcome card (one per guest)' }
  },
  ivoire: {
    name: 'Maison Ivoire',
    page: 'suite-ivoire.html',
    colours: { taupe: 'Ivory & Taupe', gold: 'Ivory & Champagne Gold', bordeaux: 'Ivory & Bordeaux' },
    pieces: { invitation: 'Invitation', details: 'Details card', doily: 'Locations doily', seal: 'Wax seal & satin ribbon', welcome: 'Welcome card (one per guest)' }
  },
  kensington: {
    name: 'Kensington',
    page: 'suite-kensington.html',
    colours: { navy: 'Navy & Gold', bordeaux: 'Bordeaux & Gold', forest: 'Forest & Gold' },
    pieces: { invitation: 'Invitation', details: 'Details card', doily: 'Locations doily', seal: 'Wax seal & velvet ribbon', welcome: 'Welcome card (one per guest)' }
  },
  ashcombe: {
    name: 'Ashcombe',
    page: 'suite-ashcombe.html',
    colours: { olive: 'Olive & Bordeaux', sage: 'All Olive', taupe: 'Champagne & Taupe' },
    pieces: { invitation: 'Invitation', details: 'Details card', doily: 'Locations doily', seal: 'Wax seal & chiffon ribbon', welcome: 'Welcome card (one per guest)' }
  },
  rose: {
    name: 'Belle Époque Rose',
    page: 'suite-rose.html',
    colours: { rose: 'Blush & Rose', bordeaux: 'Blush & Bordeaux', champagne: 'Ivory & Champagne' },
    pieces: { invitation: 'Invitation with satin bow', details: 'Details card', doily: 'Locations doily', pearls: 'Pearl strand detail', welcome: 'Welcome card (one per guest)' }
  },
  hartwell: {
    name: 'Hartwell',
    page: 'suite-hartwell.html',
    colours: { bordeaux: 'Bordeaux on Ivory', olive: 'Olive on Ivory', taupe: 'Taupe on Ivory' },
    pieces: { invitation: 'Invitation with crest', details: 'Details card', rsvp: 'Reply card' }
  },
  oliveraie: {
    name: 'Oliveraie',
    page: 'suite-oliveraie.html',
    colours: { olive: 'Olive & Gold', bordeaux: 'Bordeaux & Gold', navy: 'Midnight & Gold' },
    pieces: { invitation: 'Invitation, gold-effect on coloured card', details: 'Details card', rsvp: 'Reply card', seal: 'Gold wax seal for the envelope' }
  },
  valmont: {
    name: 'Valmont',
    page: 'suite-valmont.html',
    colours: { bordeaux: 'Ivory & Bordeaux', olive: 'Ivory & Olive', taupe: 'Champagne & Taupe' },
    pieces: { invitation: 'Invitation', vellum: 'Vellum band', details: 'Details card', rsvp: 'Reply card', seal: 'Wax seal on the band' }
  },
  montvallon: {
    name: 'Montvallon',
    page: 'suite-montvallon.html',
    colours: { espresso: 'Espresso & Champagne', burgundy: 'Burgundy & Champagne', olive: 'Olive & Cream' },
    pieces: { invitation: 'Invitation', details: 'Details card', rsvp: 'Reply card', seal: 'Wax seal for the envelope' }
  },
  ondine: {
    name: 'Ondine',
    page: 'suite-ondine.html',
    colours: { burgundy: 'Burgundy & Ivory', chocolate: 'Chocolate & Ivory', periwinkle: 'Periwinkle & Plum' },
    pieces: { invitation: 'Invitation', details: 'Details card', rsvp: 'Reply card', seal: 'Wax seal for the envelope' }
  },
  glicine: {
    name: 'Glicine',
    page: 'suite-glicine.html',
    colours: { lake: "Lake Blue & Wisteria", pistachio: "Pistachio & Wisteria", plum: "Plum & Wisteria" },
    pieces: { invitation: 'Invitation', details: 'Details card', rsvp: 'Reply card', seal: 'Wax seal for the envelope' }
  },
  vigna: {
    name: 'Vigna',
    page: 'suite-vigna.html',
    colours: { wine: "Wine & Sepia", cypress: "Cypress & Sepia", sienna: "Sienna & Sepia" },
    pieces: { invitation: 'Invitation', details: 'Details card', rsvp: 'Reply card', seal: 'Wax seal for the envelope' }
  },
  zagara: {
    name: 'Zagara',
    page: 'suite-zagara.html',
    colours: { cobalt: "Cobalt & Saffron", verde: "Verde & Lemon", bordeaux: "Bordeaux & Saffron" },
    pieces: { invitation: 'Invitation', details: 'Details card', rsvp: 'Reply card', seal: 'Wax seal for the envelope' }
  },
  hollis: {
    name: 'Hollis',
    page: 'suite-hollis.html',
    colours: { navy: "Navy & Gilt", green: "Racing Green & Gilt", bordeaux: "Bordeaux & Gilt" },
    pieces: { invitation: 'Invitation', details: 'Details card', rsvp: 'Reply card', seal: 'Wax seal for the envelope' }
  },
  riva: {
    name: 'Riva',
    page: 'suite-riva.html',
    colours: { coolblue: 'Cool Blue & Burgundy', plum: 'Periwinkle & Plum', sage: 'Sage & Burgundy' },
    pieces: { invitation: 'Invitation', details: 'Details card', rsvp: 'Reply card', seal: 'Wax seal for the envelope' }
  },
  cygnes: {
    name: 'Les Cygnes',
    page: 'suite-cygnes.html',
    colours: { blue: 'Swan Blue on Ivory', plum: 'Periwinkle on Plum', burgundy: 'Burgundy on Champagne' },
    pieces: { invitation: 'Invitation', details: 'Details card', rsvp: 'Reply card', seal: 'Wax seal for the envelope' }
  },
  cygne: {
    name: 'Le Cygne',
    page: 'suite-cygne.html',
    colours: { burgundy: 'Burgundy on Champagne', plum: 'Plum on Periwinkle', navy: 'Navy on Ivory' },
    pieces: { invitation: 'Invitation', details: 'Details card', rsvp: 'Reply card', seal: 'Wax seal for the envelope' }
  },
  salon: {
    name: 'Le Salon',
    page: 'suite-salon.html',
    colours: { velvet: 'Plum Velvet', silver: 'Silver & Plum' },
    pieces: { invitation: 'Invitation', details: 'Details card', rsvp: 'Reply card', seal: 'Wax seal for the envelope' }
  },
  portrait: {
    name: 'Wedding Party Portrait',
    page: 'palette.html',
    portrait: true,
    colours: { ivory: 'Ivory paper', linen: 'Warm linen' },
    pieces: { portrait: 'Wedding party portrait, 8 × 10 in' }
  },
  belle: {
    name: 'Belle Époque',
    page: 'suite-belle-epoque.html',
    colours: { sage: 'Sage Green', gold: 'Champagne Gold', blue: 'Midnight Blue' },
    pieces: { invitation: 'Invitation', details: 'Details card', doily: 'Locations doily', seal: 'Wax seal & silk ribbon', welcome: 'Welcome card (one per guest)' }
  }
};

// Which design draws each piece, and the colours for each colourway.
// Used by the live preview and by the PDF maker, so customers get exactly what they approved.
window.DESIGNS = {
  jardin: { doilyPaper: '#F8F3E8', pieces: { invitation: 'Fae-JardinDesFees', details: 'Suite-Details', doily: 'Suite-Doily', welcome: 'Welcome-Botanical' },
    colours: {
      sage: { paper: '#F6F0E4', ink: '#3F4B36', card: '#4A5A3E', leaf1: '#6F8160', leaf2: '#8E9E7C' },
      eucalyptus: { paper: '#F4F2EB', ink: '#2F4646', card: '#3A5552', leaf1: '#5E7F7A', leaf2: '#8FA9A2' },
      golden: { paper: '#F7F0E0', ink: '#4F4128', card: '#6B5A36', leaf1: '#8A7A4E', leaf2: '#B0A06E' } } },
  foret: { doilyPaper: '#F7F2E6', pieces: { invitation: 'Fae-ForetEnchantee', details: 'Suite-Details', doily: 'Suite-Doily', welcome: 'Welcome-Botanical' },
    colours: {
      forest: { paper: '#F5EFE2', ink: '#3B4733', card: '#3E4D35', light: '#E9E2B8', forest1: '#7F9270', forest2: '#34422D' },
      moonlight: { paper: '#F3F2EC', ink: '#2F3E40', card: '#34484B', light: '#DDE6E3', forest1: '#7D9590', forest2: '#2C3D3E' },
      dusk: { paper: '#F6EEE0', ink: '#4A3D2A', card: '#5A4630', light: '#F0D9AE', forest1: '#94896A', forest2: '#3E3627' } } },
  lys: { doilyPaper: '#FAF6EE', pieces: { invitation: 'Fae-LysLavande', details: 'Suite-Details', doily: 'Suite-Doily', welcome: 'Welcome-Botanical' },
    colours: {
      lavender: { paper: '#F8F4EC', ink: '#4A4458', card: '#5C536E', lav1: '#B7ABCB', lav2: '#9C8FB6' },
      blue: { paper: '#F6F5F0', ink: '#34405A', card: '#3E4B68', lav1: '#AEB9D3', lav2: '#8C9BC0' },
      ivory: { paper: '#F8F5EC', ink: '#3F4B36', card: '#4A5A3E', lav1: '#ECE7D8', lav2: '#D6CEB6' } } },
  savedate: { pieces: { std_arch: 'STD-Champagne', std_avion: 'STD-ParAvion', std_gold: 'STD-Bordeaux', std_riviera: 'STD-Riviera', std_lumieres: 'STD-Lumieres' },
    colours: { bordeaux: { ink: '#5A1E29', card: '#5A1E29' }, navy: { ink: '#1F2A44', card: '#1F2A44' }, olive: { ink: '#3E4A2E', card: '#3E4A2E' } } },
  riviera: { doilyPaper: '#F8F3EA', pieces: { invitation: 'Mer-RivieraSoir', details: 'Suite-Details', doily: 'Suite-Doily', welcome: 'Welcome-Champagne' },
    colours: { sunset: { paper: '#F8F3EA', ink: '#24324F', card: '#24324F' } } },
  cotedazur: { doilyPaper: '#F8F3EA', pieces: { invitation: 'Mer-CoteAzur', details: 'Suite-Details', doily: 'Suite-Doily', welcome: 'Welcome-Champagne' },
    colours: { navy: { paper: '#F8F3EA', ink: '#24324F', card: '#24324F' }, bordeaux: { paper: '#F8F3EA', ink: '#5A1E29', card: '#5A1E29' }, olive: { paper: '#F8F3EA', ink: '#3E4A2E', card: '#3E4A2E' } } },
  lumieres: { doilyPaper: '#F7F1E6', pieces: { invitation: 'Mer-Lumieres', details: 'Suite-Details', doily: 'Suite-Doily', welcome: 'Welcome-Champagne' },
    colours: { dusk: { paper: '#F4EDE2', ink: '#24324F', card: '#24324F' } } },
  voile: { doilyPaper: '#FAF5EE', pieces: { invitation: 'Mer-VoileBlanche', details: 'Suite-Details', doily: 'Suite-Doily', welcome: 'Welcome-Champagne' },
    colours: { navy: { paper: '#F7F0E8', ink: '#24324F', card: '#24324F' }, bordeaux: { paper: '#F7F0E8', ink: '#5A1E29', card: '#5A1E29' }, olive: { paper: '#F7F0E8', ink: '#3E4A2E', card: '#3E4A2E' } } },
  manam: { doilyPaper: '#FBF6EF', photo: true, pieces: { invitation: 'Manam-I-Arch', vellum: 'Champ-Vellum', details: 'Suite-Details', doily: 'Suite-Doily', welcome: 'Welcome-Champagne' },
    colours: { bordeaux: { paper: '#F2E7DA', ink: '#5A1E29', card: '#5A1E29', bg1: '#7B2A37', bg2: '#4A1520', bg3: '#240910', seal: '#6A2633' }, espresso: { paper: '#F2E7DA', ink: '#3E2A22', card: '#3E2A22', bg1: '#6E4C3D', bg2: '#3E2A22', bg3: '#1C120E', seal: '#5C3B2E' }, navy: { paper: '#F2E7DA', ink: '#1F2A44', card: '#1F2A44', bg1: '#3A4C72', bg2: '#1F2A44', bg3: '#0D1322', seal: '#2C3D62' } } },
  champagne: { doilyPaper: '#F4EBDF', pieces: { invitation: 'Champ-Invitation', vellum: 'Champ-Vellum', rsvp: 'Champ-RSVP', doily: 'Suite-Doily', welcome: 'Welcome-Champagne' },
    colours: { bordeaux: { paper: '#EEE2D3', ink: '#5A1E29', card: '#5A1E29' }, taupe: { paper: '#F4EFE6', ink: '#4E443B', card: '#8C7356' }, olive: { paper: '#EEE2D3', ink: '#3E4A2E', card: '#4A5236' } } },
  ivoire: { doilyPaper: '#FBFAF6', pieces: { invitation: 'Ivoire-Invitation', details: 'Ivoire-Details', doily: 'Suite-Doily', welcome: 'Welcome-Champagne' },
    colours: { taupe: { ink: '#4E443B' }, gold: { ink: '#8C7356' }, bordeaux: { ink: '#5A1E29' } } },
  kensington: { doilyPaper: '#F7F3EA', pieces: { invitation: 'Ken-Invitation', details: 'Ken-Details', doily: 'Suite-Doily', welcome: 'Welcome-Champagne' },
    colours: { navy: { ink: '#1F2A44', card: '#1F2A44' }, bordeaux: { ink: '#5A1E29', card: '#5A1E29' }, forest: { ink: '#3E4A2E', card: '#3E4A2E' } } },
  ashcombe: { doilyPaper: '#F6F1E6', pieces: { invitation: 'Suite-Invitation', details: 'Suite-Details', doily: 'Suite-Doily', welcome: 'Welcome-Botanical' },
    colours: { olive: { paper: '#EFE9DC', ink: '#3C1F24', card: '#5A1E29' }, sage: { paper: '#EFE9DC', ink: '#3E4A2E', card: '#4A5236' }, taupe: { paper: '#F6F2EA', ink: '#4E443B', card: '#8C7356' } } },
  hartwell: { pieces: { invitation: 'Hartwell-Invitation', details: 'Hartwell-Details', rsvp: 'Hartwell-RSVP' },
    colours: {
      bordeaux: { paper: '#F7F3EA', ink: '#5B1E2A', card: '#5B1E2A', cream: '#F1E6D6', env: '#5D6446' },
      olive: { paper: '#F7F3EA', ink: '#3E4A2E', card: '#4A5236', cream: '#F1EBDB', env: '#5B1E2A' },
      taupe: { paper: '#F8F4EC', ink: '#4E443B', card: '#8C7356', cream: '#F6F0E4', env: '#A99A82' } } },
  oliveraie: { pieces: { invitation: 'Oliveraie-Invitation', details: 'Oliveraie-Details', rsvp: 'Oliveraie-RSVP' },
    colours: {
      olive: { board: '#4B5236', edgeDark: '#2E3320', edgeLight: '#9AA07A', paper: '#F4EFE3' },
      bordeaux: { board: '#5A1E29', edgeDark: '#33101A', edgeLight: '#A0606C', paper: '#F4EFE3' },
      navy: { board: '#1F2A44', edgeDark: '#0F1526', edgeLight: '#5D6B8C', paper: '#F3F0E8' } } },
  valmont: { pieces: { invitation: 'Valmont-Invitation', vellum: 'Valmont-Vellum', details: 'Valmont-Details', rsvp: 'Valmont-RSVP' },
    colours: {
      bordeaux: { paper: '#F4EEE3', ink: '#4A1C24', card: '#4A1C24', cream: '#F2E8DA', waxHi: '#7A2533', wax: '#5A1A26', waxLo: '#360E15', waxInk: '#7A2533' },
      olive: { paper: '#F4EEE3', ink: '#3E4A2E', card: '#4A5236', cream: '#F1EBDB', waxHi: '#6E7A50', wax: '#4A5236', waxLo: '#2A2F1C', waxInk: '#6E7A50' },
      taupe: { paper: '#F7F2E9', ink: '#4E443B', card: '#8C7356', cream: '#F6F0E4', waxHi: '#D9BE84', wax: '#B8954F', waxLo: '#8C6A2C', waxInk: '#C9A866' } } },
  montvallon: { pieces: { invitation: 'Montvallon-Invitation', details: 'Montvallon-Details', rsvp: 'Montvallon-RSVP' },
    colours: { espresso: { paper: '#3B2821', ink: '#E6D2B0', env: '#E8D8BE', liner: '#3B2821', liner2: '#5A4033', wax: '#B8954F', waxInk: '#C9A866' }, burgundy: { paper: '#4A1820', ink: '#E6D2B0', env: '#EADCC6', liner: '#4A1820', liner2: '#6B2C36', wax: '#B8954F', waxInk: '#C9A866' }, olive: { paper: '#3A4029', ink: '#EADFC6', env: '#EADFC6', liner: '#3A4029', liner2: '#56603E', wax: '#B8954F', waxInk: '#C9A866' } } },
  ondine: { pieces: { invitation: 'Ondine-Invitation', details: 'Ondine-Details', rsvp: 'Ondine-RSVP' },
    colours: { burgundy: { back: '#5A1E29', paper: '#FAF3E8', ink: '#4A1C24', env: '#F3EADB', liner: '#5A1E29', liner2: '#F6F0E4', wax: '#B8954F', waxInk: '#C9A866' }, chocolate: { back: '#3B2821', paper: '#F8F1E6', ink: '#3B2821', env: '#EFE4D2', liner: '#3B2821', liner2: '#F3EADB', wax: '#B8954F', waxInk: '#C9A866' }, periwinkle: { back: '#8E96CF', paper: '#FAF4EC', ink: '#4A1F3D', env: '#F2ECE6', liner: '#4A1F3D', liner2: '#F2ECE6', wax: '#4A1F3D', waxInk: '#6E4566' } } },
  glicine: { pieces: { invitation: 'Glicine-Invitation', details: 'Glicine-Details', rsvp: 'Glicine-RSVP' },
    colours: {"lake": {"paper": "#F5F1E9", "ink": "#4A5E70", "accent": "#B3A6D0", "accent2": "#7D6AA8", "leaf": "#98A67F", "stem": "#6B5A4A", "env": "#EEE8DD", "liner": "#4A5E70", "liner2": "#DCD3E6", "wax": "#C9BEDC", "waxInk": "#A99CC4"}, "pistachio": {"paper": "#F6F3E8", "ink": "#5B6A48", "accent": "#B9AAD4", "accent2": "#8370AE", "leaf": "#A3B184", "stem": "#6E5E48", "env": "#EFEADC", "liner": "#5B6A48", "liner2": "#E1DCC8", "wax": "#B9C29E", "waxInk": "#98A27C"}, "plum": {"paper": "#F7F1EA", "ink": "#4A1F3D", "accent": "#A796C9", "accent2": "#6E4F8E", "leaf": "#8E9A76", "stem": "#5A3E44", "env": "#F1EAE6", "liner": "#4A1F3D", "liner2": "#E4DCEA", "wax": "#4A1F3D", "waxInk": "#6E4566"}} },
  vigna: { pieces: { invitation: 'Vigna-Invitation', details: 'Vigna-Details', rsvp: 'Vigna-RSVP' },
    colours: {"wine": {"paper": "#F3EADA", "ink": "#6B1F2B", "sepia": "#7B5A3E", "accent2": "#6B1F2B", "env": "#EDE2CF", "liner": "#6B1F2B", "liner2": "#E6D6BC", "wax": "#6B1F2B", "waxInk": "#8A3542"}, "cypress": {"paper": "#F2EBDC", "ink": "#33402F", "sepia": "#6E5A40", "accent2": "#33402F", "env": "#ECE3D0", "liner": "#33402F", "liner2": "#DCD3BC", "wax": "#3B4A35", "waxInk": "#5A6B50"}, "sienna": {"paper": "#F5ECDD", "ink": "#8A4A2B", "sepia": "#6B4A33", "accent2": "#8A4A2B", "env": "#EFE3CF", "liner": "#8A4A2B", "liner2": "#E8D3B8", "wax": "#8A4A2B", "waxInk": "#A9653F"}} },
  zagara: { pieces: { invitation: 'Zagara-Invitation', details: 'Zagara-Details', rsvp: 'Zagara-RSVP' },
    colours: {"cobalt": {"paper": "#FBF6EA", "ink": "#24468A", "accent": "#E6B13E", "leaf": "#4C7A5A", "accent2": "#24468A", "env": "#F1EADB", "liner": "#24468A", "liner2": "#FBF6EA", "wax": "#24468A", "waxInk": "#4565A6"}, "verde": {"paper": "#FAF6EA", "ink": "#2F5D4E", "accent": "#E8C14E", "leaf": "#6B8F5A", "accent2": "#2F5D4E", "env": "#F0EADB", "liner": "#2F5D4E", "liner2": "#FAF6EA", "wax": "#2F5D4E", "waxInk": "#4F7D6C"}, "bordeaux": {"paper": "#FAF4E8", "ink": "#6A1E2B", "accent": "#D9A344", "leaf": "#5E6E47", "accent2": "#6A1E2B", "env": "#F0E8DA", "liner": "#6A1E2B", "liner2": "#FAF4E8", "wax": "#6A1E2B", "waxInk": "#8A3542"}} },
  hollis: { pieces: { invitation: 'Hollis-Invitation', details: 'Hollis-Details', rsvp: 'Hollis-RSVP' },
    colours: {"navy": {"paper": "#FBF8F1", "ink": "#1F2A44", "gilt": "#B8954F", "accent2": "#1F2A44", "env": "#F1ECE1", "liner": "#1F2A44", "liner2": "#2E3B5A", "wax": "#1F2A44", "waxInk": "#3C4A6B"}, "green": {"paper": "#FBF8F1", "ink": "#24402F", "gilt": "#B8954F", "accent2": "#24402F", "env": "#F1ECE1", "liner": "#24402F", "liner2": "#355640", "wax": "#24402F", "waxInk": "#44624E"}, "bordeaux": {"paper": "#FBF8F1", "ink": "#5A1E29", "gilt": "#B8954F", "accent2": "#5A1E29", "env": "#F1ECE1", "liner": "#5A1E29", "liner2": "#7A2E3B", "wax": "#5A1A26", "waxInk": "#7A2533"}} },
  riva: { pieces: { invitation: 'Riva-Invitation', details: 'Riva-Details', rsvp: 'Riva-RSVP' },
    colours: { coolblue: { border: '#5A1E29', card: '#6E8DB0', ink: '#F6F0E4', env: '#EEE6D8', liner: '#5A1E29', liner2: '#7A2E3B', wax: '#5A1A26', waxInk: '#7A2533' }, plum: { border: '#3E1A34', card: '#8E96CF', ink: '#FAF4EC', env: '#EEE8EE', liner: '#3E1A34', liner2: '#5A2B4E', wax: '#4A1F3D', waxInk: '#6E4566' }, sage: { border: '#5A1E29', card: '#8E9C80', ink: '#FAF5EA', env: '#EEE6D8', liner: '#5A1E29', liner2: '#7A2E3B', wax: '#5A1A26', waxInk: '#7A2533' } } },
  cygnes: { pieces: { invitation: 'Cygnes-Invitation', details: 'Cygnes-Details', rsvp: 'Cygnes-RSVP' },
    colours: { blue: { paper: '#F8F3EA', ink: '#3E5C84', env: '#EFE8DA', liner: '#3E5C84', liner2: '#5B7AA4', wax: '#B8954F', waxInk: '#C9A866' }, plum: { paper: '#3E1A34', ink: '#A9B0E2', env: '#B7BDE6', liner: '#3E1A34', liner2: '#5A2B4E', wax: '#4A1F3D', waxInk: '#6E4566' }, burgundy: { paper: '#F3EBDD', ink: '#5A1E29', env: '#F1E8D8', liner: '#5A1E29', liner2: '#F6F0E4', wax: '#5A1A26', waxInk: '#7A2533' } } },
  cygne: { pieces: { invitation: 'Cygne-Invitation', details: 'Cygne-Details', rsvp: 'Cygne-RSVP' },
    colours: { burgundy: { back: '#F3EBDD', paper: '#F3EBDD', ink: '#5A1E29', wavyShow: 'none', plainShow: 'inline', env: '#F1E8D8', liner: '#5A1E29', liner2: '#F6F0E4', wax: '#5A1A26', waxInk: '#7A2533' }, plum: { back: '#8E96CF', paper: '#FAF4EC', ink: '#4A1F3D', wavyShow: 'inline', plainShow: 'none', env: '#F2ECE6', liner: '#4A1F3D', liner2: '#F2ECE6', wax: '#4A1F3D', waxInk: '#6E4566' }, navy: { back: '#F7F3EB', paper: '#F7F3EB', ink: '#25304A', wavyShow: 'none', plainShow: 'inline', env: '#EFE8DA', liner: '#25304A', liner2: '#F6F0E4', wax: '#B8954F', waxInk: '#C9A866' } } },
  salon: { pieces: { invitation: 'Salon-Invitation', details: 'Salon-Details', rsvp: 'Salon-RSVP' },
    colours: { velvet: { paper: '#2A0E25', ink: '#F4EEF2', soft: '#C9C3CF', velvetShow: 'inline', silverShow: 'none', env: '#B7BDE6', liner: '#3E1A34', liner2: '#5A2B4E', wax: '#4A1F3D', waxInk: '#6E4566', linen: '#CFC8CF' },
      silver: { paper: '#D7D4DA', ink: '#3E1A34', soft: '#3E1A34', velvetShow: 'none', silverShow: 'inline', env: '#3E1A34', liner: '#3E1A34', liner2: '#5A2B4E', wax: '#4A1F3D', waxInk: '#6E4566', linen: '#D6D0D4' } } },
  portrait: { pieces: { portrait: 'Party-Portrait' }, colours: { ivory: { paper: '#F8F2E6', ink: '#4A1C24' }, linen: { paper: '#EFE6D6', ink: '#4A1C24' } } },
  belle: { doilyPaper: '#F6F2E8', pieces: { invitation: 'Paris-Nouveau', details: 'Suite-Details', doily: 'Suite-Doily', welcome: 'Welcome-Botanical' },
    colours: { sage: { ink: '#3F4B3B', card: '#3F4B3B' }, gold: { ink: '#8C7356', card: '#8C7356' }, blue: { ink: '#2E3A55', card: '#2E3A55' } } },
  rose: { doilyPaper: '#FBF3EF', pieces: { invitation: 'Pin-BelleRose', details: 'Suite-Details', doily: 'Suite-Doily', welcome: 'Welcome-Champagne' },
    colours: {
      rose: { ink: '#8E5563', script: '#C27382', bow: '#EBB4BE', bowLight: '#F7E1E5', bowDark: '#BC9098', card: '#B9848C' },
      bordeaux: { ink: '#5A1E29', script: '#6A2633', bow: '#EBB4BE', bowLight: '#F7E1E5', bowDark: '#BC9098', card: '#5A1E29' },
      champagne: { ink: '#6E5A3C', script: '#8C7356', bow: '#E9DCC4', bowLight: '#F6F0E6', bowDark: '#BAB09D', card: '#8C7356' } } },
  opera: { doilyPaper: '#F7F1E6', pieces: { invitation: 'C3-Opera', details: 'Ivoire-Details', doily: 'Suite-Doily', welcome: 'Welcome-Champagne' },
    colours: { bordeaux: { ink: '#5A1E29' } } },
  signature: { doilyPaper: '#FBF8F2', pieces: { invitation: 'C3-Signature', details: 'Ivoire-Details', doily: 'Suite-Doily', welcome: 'Welcome-Champagne' },
    colours: { gold: { ink: '#5E4E3C' }, bordeaux: { ink: '#5A1E29' }, navy: { ink: '#1F2A44' } } },
  roseantique: { doilyPaper: '#FBF6EF', pieces: { invitation: 'C3-RoseAntique', details: 'Suite-Details', doily: 'Suite-Doily', welcome: 'Welcome-Champagne' },
    colours: { rose: { paper: '#F2E2DC', ink: '#6A2633', card: '#6A2633' }, ivory: { paper: '#F6EEE6', ink: '#8C7356', card: '#8C7356' }, sand: { paper: '#EFE2D2', ink: '#4E443B', card: '#8C7356' } } },
  sage: { doilyPaper: '#F6F2E8', pieces: { invitation: 'C3-Sage', details: 'Suite-Details', doily: 'Suite-Doily', welcome: 'Welcome-Botanical' },
    colours: {
      sage: { card: '#A3AE93', ink: '#3E4A2E', details: { card: '#3E4A2E' } },
      sand: { card: '#C9B9A0', ink: '#4E443B', details: { card: '#4E443B' } },
      rose: { card: '#B9A2A0', ink: '#5A1E29', details: { card: '#5A1E29' } } } }
};

// The dress code card goes with every suite: one design, in each suite's paper and ink.
Object.entries(window.CATALOG).forEach(([id, s]) => {
  if (s.cards || s.digitalOnly || s.portrait || !window.DESIGNS[id]) return;
  s.pieces.attire = 'Dress code card';
  window.DESIGNS[id].pieces.attire = 'Attire-Card';
  // Wedding-day pieces and addressed envelopes, priced per guest, per table or once.
  Object.assign(s.pieces, { menu: 'Menu cards (one per guest)', place: 'Place cards with guest names', tablenumbers: 'Table numbers', seating: 'Seating chart', envelope: 'Addressed envelopes',
    note: 'A printed note for every guest', notehand: 'A handwritten note for every guest', wishcards: 'Wish Library cards', wishsign: 'Wish Library sign', wishdividers: 'Wish Library divider cards (set of six)' });
  Object.assign(window.DESIGNS[id].pieces, { menu: 'Day-Menu', place: 'Day-Place', tablenumbers: 'Day-Table', seating: 'Day-Seating', envelope: 'Envelope-Address',
    note: 'Note-Card', notehand: 'Note-Card', wishcards: 'Wish-Card', wishsign: 'Wish-Sign', wishdividers: 'Wish-Dividers' });
});

// The colours to draw one piece with.
window.designProps = function (suite, colour, piece) {
  const s = window.DESIGNS[suite];
  if (!s) return {};
  const c = s.colours[colour] || Object.values(s.colours)[0] || {};
  const out = {};
  for (const [k, v] of Object.entries(c)) if (typeof v === 'string') out[k] = v;
  if (piece === 'doily') out.paper = s.doilyPaper;
  if (['attire', 'menu', 'place', 'tablenumbers', 'seating', 'envelope', 'note', 'notehand', 'wishcards', 'wishsign', 'wishdividers'].includes(piece)) return { paper: c.paper && c.paper !== c.card ? c.paper : '#F7F3EA', ink: c.ink || c.board || c.card || '#4A1C24' };
  return Object.assign(out, c[piece] || {});
};
