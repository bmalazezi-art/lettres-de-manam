// ✏️ Your shop settings. Change the numbers, save, and the website updates on its own.

window.SHOP = {
  // Your social accounts. Fill in your usernames (without @). Leave empty to hide a link.
  // Where customers can write to you. Shown on every page.
  contactEmail: 'lettresdemanam@gmail.com',

  // Payment by bank transfer. Customers see these details after ordering and in their order email,
  // and pay with their order number as the reference. Paste your details between the quotes.
  // Nothing is shown until the IBAN is filled in. When the money arrives, open the order in admin
  // and fill in "Confirm the payment": the files are then made and sent out automatically.
  bankTransfer: {
    active: true,
    accountHolder: '',   // the name on the account, exactly as the bank has it
    iban: '',            // starts with XK, 20 characters (spaces are fine)
    bic: '',             // the bank's SWIFT/BIC code, for payments from abroad
    bankName: '',        // e.g. 'ProCredit Bank Kosovo'
    payWithinDays: 7     // unpaid orders after this many days can be cancelled
  },

  // Your business details for the Terms of sale page. Fill in what is on your business registration.
  // Leave empty and the page says "a business registered in the Republic of Kosovo".
  legal: {
    name: '',          // e.g. 'Lettres de Manam, sole proprietor Jane Doe'
    address: '',       // e.g. 'Rruga ..., 10000 Prishtinë, Kosovo'
    registration: ''   // e.g. 'Business no. 81xxxxxx'
  },

  social: {
    pinterest: 'lettresdemanam',
    tiktok: 'lettresdemanam',
    instagram: 'lettresdemanam',
    // Pinterest → Settings → Claim website gives you a code like "a1b2c3…". Paste it here.
    pinterestVerify: ''
  },

  // Real words from your couples, shown on the home page. The section stays hidden until you add one.
  // Only add reviews customers really sent you (with their OK to show them). Example:
  //   { quote: 'Our guests kept the invitations on their fridge.', names: 'Sara & Luka', place: 'Prishtinë', suite: 'Champagne & Bordeaux' },
  reviews: [],

  currency: '€',
  minimumInvitations: 25,

  // Where orders are sent. '/api/order' saves them on your computer while you test (in the orders/ folder).
  // When the site goes live this becomes your order service (for example a Formspree or Shopify address).
  orderEndpoint: '/api/order',


  // Welcome cards (welcome) are priced per card and ordered per guest, one for every chair.
  // Prices per piece, per guest. These are suggested starting prices: check them against
  // what your printer charges you (aim for about 3× your cost per piece).
  prices: {
    savedate:   { std_arch: 2.90, std_avion: 2.60, std_gold: 2.90, std_riviera: 2.90, std_lumieres: 2.90 },   // per card
    riviera:    { invitation: 5.90, details: 2.20, doily: 2.40, welcome: 1.40 },
    cotedazur:  { invitation: 5.40, details: 2.20, doily: 2.40, welcome: 1.40 },
    lumieres:   { invitation: 5.90, details: 2.20, doily: 2.40, welcome: 1.40 },
    voile:      { invitation: 5.60, details: 2.20, doily: 2.40, welcome: 1.40 },
    jardin:     { invitation: 5.40, details: 2.20, doily: 2.40, welcome: 1.40 },
    foret:      { invitation: 5.90, details: 2.20, doily: 2.40, seal: 1.90, welcome: 1.40 },
    lys:        { invitation: 5.60, details: 2.20, doily: 2.40, pearls: 1.60, welcome: 1.40 },
    manam:      { invitation: 8.90, vellum: 3.50, details: 2.40, doily: 2.40, seal: 1.90, welcome: 1.40 },
    opera: { invitation: 6.20, details: 2.40, doily: 2.40, seal: 1.90, welcome: 1.40 },
    signature: { invitation: 5.50, details: 2.20, doily: 2.40, seal: 1.90, welcome: 1.40 },
    roseantique: { invitation: 4.90, details: 2.20, doily: 2.40, pearls: 1.60, seal: 1.90, welcome: 1.40 },
    sage: { invitation: 5.40, details: 2.20, doily: 2.40, pearls: 1.60, welcome: 1.40 },
    champagne:  { invitation: 4.90, vellum: 1.60, rsvp: 1.90, doily: 2.40, seal: 1.90, welcome: 1.40 },
    ivoire:     { invitation: 4.90, details: 2.20, doily: 2.40, seal: 1.90, welcome: 1.40 },
    kensington: { invitation: 5.90, details: 2.90, doily: 2.40, seal: 1.90, welcome: 1.40 },   // gold print + real wax seal
    ashcombe:   { invitation: 4.50, details: 2.20, doily: 2.40, seal: 1.90, welcome: 1.40 },
    rose:       { invitation: 5.20, details: 2.20, doily: 2.40, pearls: 1.60, welcome: 1.40 },
    montvallon: { invitation: 5.20, details: 2.20, rsvp: 2.20, seal: 1.90 },
    ondine:     { invitation: 5.40, details: 2.20, rsvp: 2.20, seal: 1.90 },   // two layers
    riva:       { invitation: 5.40, details: 2.20, rsvp: 2.20, seal: 1.90 },   // two layers
    glicine:    { invitation: 5.40, details: 2.20, rsvp: 2.20, seal: 1.90 },
    vigna:      { invitation: 5.40, details: 2.20, rsvp: 2.20, seal: 1.90 },
    zagara:     { invitation: 5.60, details: 2.20, rsvp: 2.20, seal: 1.90 },
    hollis:     { invitation: 5.60, details: 2.20, rsvp: 2.20, seal: 1.90 },
    cygnes:     { invitation: 5.20, details: 2.20, rsvp: 2.20, seal: 1.90 },
    cygne:      { invitation: 5.20, details: 2.20, rsvp: 2.20, seal: 1.90 },
    salon:      { invitation: 5.60, details: 2.40, rsvp: 2.20, seal: 1.90 },   // full-colour florals
    portrait:   { portrait: 29 },                                   // the wedding party portrait print, 8 × 10 in
    hartwell:   { invitation: 5.90, details: 2.40, rsvp: 2.20 },               // letterpress-style print
    oliveraie:  { invitation: 6.40, details: 2.40, rsvp: 2.20, seal: 1.90 },   // gold-effect print + real wax seal
    valmont:    { invitation: 5.50, vellum: 1.60, details: 2.40, rsvp: 2.20, seal: 1.90 },
    belle:      { invitation: 4.50, details: 2.20, doily: 2.40, seal: 1.90, welcome: 1.40 }
  },

  // Digital files: the customer gets a print-ready PDF and a phone version (for WhatsApp, email,
  // Instagram) and prints it themselves. One price per design, however many guests.
  // Pieces not listed here (wax seals, ribbons, pearls) only exist in print.
  // Products sold per card (each piece is a different design, customers pick one).
  perCard: ['savedate'],


  // The dress code card, added to any suite: price per card (one per invitation).
  // Wedding-day pieces: menus per guest, place cards per name, table numbers per table,
  // one seating chart (16 × 24 in), and addressed envelopes per guest (envelope included).
  // Notes for guests: printed in our script (note), or written by hand in ink (notehand, slower and dearer).
  // The Wish Library: cards per card (50 suggested), one sign with a QR code for online wishes, and six tabbed divider cards that stand in any box.
  addOns: { attire: 1.80, menu: 1.60, place: 0.90, tablenumbers: 2.50, seating: 45, envelope: 1.20, note: 1.20, notehand: 4.90, wishcards: 0.90, wishsign: 18, wishdividers: 9 },

  digitalPrices: { portrait: 15, attire: 7, menu: 9, place: 9, tablenumbers: 9, seating: 19, note: 9, wishcards: 9, wishsign: 9, wishdividers: 5, invitation: 15, details: 7, rsvp: 7, doily: 7, vellum: 5, welcome: 7, std_arch: 12, std_avion: 12, std_gold: 12, std_riviera: 12, std_lumieres: 12, l_bordeaux: 49, l_olive: 49, l_avion: 49, l_riviera: 49, l_post: 49, l_postbordeaux: 49, l_gazette: 49 },
  // Buying several digital designs together: this % off when at least `from` designs are chosen.
  // Suites whose digital files cost more than the standard prices above.
  digitalOverrides: { manam: { invitation: 29, vellum: 9 } },

  digitalSet: { from: 3, percentOff: 20 },

  // Shipping for printed orders: one price per order, added at checkout.
  shipping: {
    price: 10,            // per order, to the countries in `europe`
    outsideEurope: 25,    // per order, everywhere else
    deliveryDays: '3 to 7',
    europe: [
      'Kosovo',
      'Albania',
      'North Macedonia',
      'Montenegro',
      'Germany',
      'Austria',
      'Belgium',
      'France',
      'Switzerland',
      'Sweden',
      'Norway',
      'Denmark',
      'Croatia',
      'Poland',
      'Hungary',
      'Italy'
    ],
    countries: [
      'Kosovo',
      'Albania',
      'North Macedonia',
      'Montenegro',
      'Germany',
      'Austria',
      'Belgium',
      'France',
      'Switzerland',
      'Sweden',
      'Norway',
      'Denmark',
      'Croatia',
      'Poland',
      'Hungary',
      'Italy',
      'United States',
      'Canada',
      'Turkey',
      'Saudi Arabia',
      'United Arab Emirates',
      'Brazil',
      'Argentina',
      'Qatar',
      'India',
      'Japan',
      'Egypt'
    ]
  },

  // The more invitations, the cheaper each suite becomes.
  volumeDiscounts: [
    { from: 50, percentOff: 5 },
    { from: 100, percentOff: 10 },
    { from: 150, percentOff: 15 }
  ],

  // The welcome gift for people who join your email list (shown in the sign-up box, checked on the server).
  // Each email address can use the code on one paid order. Switch off with active: false.
  welcomeOffer: {
    active: true,
    code: 'BIENVENUE10',
    percentOff: 10,
    label: 'Welcome gift'
  },

  // A real sale on top of your normal prices. Switch on with active: true.
  // Only use it when these normal prices have really been charged before:
  // in Germany and the EU the crossed-out price must be your lowest price of the last 30 days.
  sale: {
    active: false,
    percentOff: 15,
    label: 'Winter offer',
    endsOn: '2027-01-31'
  },

  // The little "Merci" card that goes in every printed box (front and back PDFs are made automatically).
  // The back starts with "Dear <their first names>," then this wish. Digital customers get the wish in their email.
  thankYouCard: {
    message: 'May your marriage be written as beautifully as your invitations: with patience in every line, laughter in every margin, and love on every page.',
    signature: 'With love, Manam',
    footer: 'SHARE YOUR DAY WITH US · @LETTRESDEMANAM'
  }
};
