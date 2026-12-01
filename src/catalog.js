// The suites, their colourways and pieces. Used by the order page.
window.CATALOG = {
  manam: {
    name: 'MANAM',
    page: 'suite-manam.html',
    photo: true,
    colours: { bordeaux: 'Champagne & Bordeaux', espresso: 'Champagne & Espresso', navy: 'Champagne & Navy' },
    pieces: { invitation: 'Invitation with your photo', vellum: 'Vellum veil, silk ribbon & pearls', details: 'Details card', doily: 'Locations doily', seal: 'Bordeaux wax seal' }
  },
  opera: {
    name: 'Opéra',
    page: 'suite-opera.html',
    colours: { bordeaux: 'Bordeaux & Gold' },
    pieces: { invitation: 'Invitation', details: 'Details card', doily: 'Locations doily', seal: 'Wax seal & velvet ribbon' }
  },
  signature: {
    name: 'Signature',
    page: 'suite-signature.html',
    colours: { gold: 'Ivory & Gold', bordeaux: 'Ivory & Bordeaux', navy: 'Ivory & Navy' },
    pieces: { invitation: 'Invitation', details: 'Details card', doily: 'Locations doily', seal: 'Wax seal & silk ribbon' }
  },
  roseantique: {
    name: 'Rose Antique',
    page: 'suite-rose-antique.html',
    colours: { rose: 'Dusty Rose & Bordeaux', ivory: 'Ivory & Champagne', sand: 'Sand & Taupe' },
    pieces: { invitation: 'Invitation', details: 'Details card', doily: 'Locations doily', pearls: 'Pearl strand detail', seal: 'Wax seal & chiffon ribbon' }
  },
  sage: {
    name: 'Château Sage',
    page: 'suite-chateau-sage.html',
    colours: { sage: 'Sage & Olive', sand: 'Sand & Taupe', rose: 'Rose & Bordeaux' },
    pieces: { invitation: 'Invitation, layered', details: 'Details card', doily: 'Locations doily', pearls: 'Pearl cluster & chiffon ribbon' }
  },
  champagne: {
    name: 'Champagne & Bordeaux',
    page: 'suite-champagne.html',
    colours: { bordeaux: 'Champagne & Bordeaux', taupe: 'Ivory & Taupe', olive: 'Champagne & Olive' },
    pieces: { invitation: 'Invitation', vellum: 'Vellum overlay', rsvp: 'R.S.V.P. card', doily: 'Locations doily', seal: 'Wax seal & velvet ribbon' }
  },
  ivoire: {
    name: 'Maison Ivoire',
    page: 'suite-ivoire.html',
    colours: { taupe: 'Ivory & Taupe', gold: 'Ivory & Champagne Gold', bordeaux: 'Ivory & Bordeaux' },
    pieces: { invitation: 'Invitation', details: 'Details card', doily: 'Locations doily', seal: 'Wax seal & satin ribbon' }
  },
  kensington: {
    name: 'Kensington',
    page: 'suite-kensington.html',
    colours: { navy: 'Navy & Gold', bordeaux: 'Bordeaux & Gold', forest: 'Forest & Gold' },
    pieces: { invitation: 'Invitation', details: 'Details card', doily: 'Locations doily', seal: 'Wax seal & velvet ribbon' }
  },
  ashcombe: {
    name: 'Ashcombe',
    page: 'suite-ashcombe.html',
    colours: { olive: 'Olive & Bordeaux', sage: 'All Olive', taupe: 'Champagne & Taupe' },
    pieces: { invitation: 'Invitation', details: 'Details card', doily: 'Locations doily', seal: 'Wax seal & chiffon ribbon' }
  },
  rose: {
    name: 'Belle Époque Rose',
    page: 'suite-rose.html',
    colours: { rose: 'Blush & Rose', bordeaux: 'Blush & Bordeaux', champagne: 'Ivory & Champagne' },
    pieces: { invitation: 'Invitation with satin bow', details: 'Details card', doily: 'Locations doily', pearls: 'Pearl strand detail' }
  },
  belle: {
    name: 'Belle Époque',
    page: 'suite-belle-epoque.html',
    colours: { sage: 'Sage Green', gold: 'Champagne Gold', blue: 'Midnight Blue' },
    pieces: { invitation: 'Invitation', details: 'Details card', doily: 'Locations doily', seal: 'Wax seal & silk ribbon' }
  }
};

// Which design draws each piece, and the colours for each colourway.
// Used by the live preview and by the PDF maker, so customers get exactly what they approved.
window.DESIGNS = {
  manam: { doilyPaper: '#FBF6EF', photo: true, pieces: { invitation: 'Manam-I-Arch', vellum: 'Champ-Vellum', details: 'Suite-Details', doily: 'Suite-Doily' },
    colours: { bordeaux: { paper: '#F2E7DA', ink: '#5A1E29', card: '#5A1E29', bg1: '#7B2A37', bg2: '#4A1520', bg3: '#240910', seal: '#6A2633' }, espresso: { paper: '#F2E7DA', ink: '#3E2A22', card: '#3E2A22', bg1: '#6E4C3D', bg2: '#3E2A22', bg3: '#1C120E', seal: '#5C3B2E' }, navy: { paper: '#F2E7DA', ink: '#1F2A44', card: '#1F2A44', bg1: '#3A4C72', bg2: '#1F2A44', bg3: '#0D1322', seal: '#2C3D62' } } },
  champagne: { doilyPaper: '#F4EBDF', pieces: { invitation: 'Champ-Invitation', vellum: 'Champ-Vellum', rsvp: 'Champ-RSVP', doily: 'Suite-Doily' },
    colours: { bordeaux: { paper: '#EEE2D3', ink: '#5A1E29', card: '#5A1E29' }, taupe: { paper: '#F4EFE6', ink: '#4E443B', card: '#8C7356' }, olive: { paper: '#EEE2D3', ink: '#3E4A2E', card: '#4A5236' } } },
  ivoire: { doilyPaper: '#FBFAF6', pieces: { invitation: 'Ivoire-Invitation', details: 'Ivoire-Details', doily: 'Suite-Doily' },
    colours: { taupe: { ink: '#4E443B' }, gold: { ink: '#8C7356' }, bordeaux: { ink: '#5A1E29' } } },
  kensington: { doilyPaper: '#F7F3EA', pieces: { invitation: 'Ken-Invitation', details: 'Ken-Details', doily: 'Suite-Doily' },
    colours: { navy: { ink: '#1F2A44', card: '#1F2A44' }, bordeaux: { ink: '#5A1E29', card: '#5A1E29' }, forest: { ink: '#3E4A2E', card: '#3E4A2E' } } },
  ashcombe: { doilyPaper: '#F6F1E6', pieces: { invitation: 'Suite-Invitation', details: 'Suite-Details', doily: 'Suite-Doily' },
    colours: { olive: { paper: '#EFE9DC', ink: '#3C1F24', card: '#5A1E29' }, sage: { paper: '#EFE9DC', ink: '#3E4A2E', card: '#4A5236' }, taupe: { paper: '#F6F2EA', ink: '#4E443B', card: '#8C7356' } } },
  belle: { doilyPaper: '#F6F2E8', pieces: { invitation: 'Paris-Nouveau', details: 'Suite-Details', doily: 'Suite-Doily' },
    colours: { sage: { ink: '#3F4B3B', card: '#3F4B3B' }, gold: { ink: '#8C7356', card: '#8C7356' }, blue: { ink: '#2E3A55', card: '#2E3A55' } } },
  rose: { doilyPaper: '#FBF3EF', pieces: { invitation: 'Pin-BelleRose', details: 'Suite-Details', doily: 'Suite-Doily' },
    colours: {
      rose: { ink: '#8E5563', script: '#C27382', bow: '#EBB4BE', bowLight: '#F7E1E5', bowDark: '#BC9098', card: '#B9848C' },
      bordeaux: { ink: '#5A1E29', script: '#6A2633', bow: '#EBB4BE', bowLight: '#F7E1E5', bowDark: '#BC9098', card: '#5A1E29' },
      champagne: { ink: '#6E5A3C', script: '#8C7356', bow: '#E9DCC4', bowLight: '#F6F0E6', bowDark: '#BAB09D', card: '#8C7356' } } },
  opera: { doilyPaper: '#F7F1E6', pieces: { invitation: 'C3-Opera', details: 'Ivoire-Details', doily: 'Suite-Doily' },
    colours: { bordeaux: { ink: '#5A1E29' } } },
  signature: { doilyPaper: '#FBF8F2', pieces: { invitation: 'C3-Signature', details: 'Ivoire-Details', doily: 'Suite-Doily' },
    colours: { gold: { ink: '#5E4E3C' }, bordeaux: { ink: '#5A1E29' }, navy: { ink: '#1F2A44' } } },
  roseantique: { doilyPaper: '#FBF6EF', pieces: { invitation: 'C3-RoseAntique', details: 'Suite-Details', doily: 'Suite-Doily' },
    colours: { rose: { paper: '#F2E2DC', ink: '#6A2633', card: '#6A2633' }, ivory: { paper: '#F6EEE6', ink: '#8C7356', card: '#8C7356' }, sand: { paper: '#EFE2D2', ink: '#4E443B', card: '#8C7356' } } },
  sage: { doilyPaper: '#F6F2E8', pieces: { invitation: 'C3-Sage', details: 'Suite-Details', doily: 'Suite-Doily' },
    colours: {
      sage: { card: '#A3AE93', ink: '#3E4A2E', details: { card: '#3E4A2E' } },
      sand: { card: '#C9B9A0', ink: '#4E443B', details: { card: '#4E443B' } },
      rose: { card: '#B9A2A0', ink: '#5A1E29', details: { card: '#5A1E29' } } } }
};

// The colours to draw one piece with.
window.designProps = function (suite, colour, piece) {
  const s = window.DESIGNS[suite];
  if (!s) return {};
  const c = s.colours[colour] || Object.values(s.colours)[0] || {};
  const out = {};
  for (const [k, v] of Object.entries(c)) if (typeof v === 'string') out[k] = v;
  if (piece === 'doily') out.paper = s.doilyPaper;
  return Object.assign(out, c[piece] || {});
};
