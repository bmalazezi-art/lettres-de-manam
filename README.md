# Lettres de Manam website

## See the website on your computer

Open Terminal and run these two commands:

```bash
cd ~/"Learn A New Language/maison-vellum-website"
```

```bash
npm run dev
```

Then open **http://localhost:4321** in Safari or Chrome.
Leave the Terminal window open. The browser refreshes by itself whenever a page or design changes.
Press `Ctrl + C` in Terminal to stop it.

## Where things are

- `src/index.html`: the home page
- `src/suite-champagne.html`: the Champagne & Bordeaux suite page
- `src/shop-config.js`: **your prices and minimum order**. Change the numbers and save.
- `src/styles.css`: colours and fonts used on every page
- `designs/`: the invitation designs, copied from the design canvas

## Orders

The order page is `src/order.html`. While you test on your computer, every order and sample
request is saved as a file in the `orders/` folder, and Terminal prints a line when one arrives.
Before the site goes live, orders need to go to a real service instead (set `orderEndpoint` in
`src/shop-config.js`).

## Payments with Paysera

1. Open a Paysera account (paysera-ks.com) and create a **Checkout project** for your website.
2. Copy `.env.example` to a new file called `.env` and paste in your **Project ID** and **Project password**.
3. Restart the site (`Ctrl + C`, then `npm run dev`). "Approve & Order" now sends customers to Paysera to pay.
4. Keep `PAYSERA_TEST=1` while you try it. Change it to `0` only when you are ready for real money.

How it works: the order is saved in `orders/` as "awaiting payment". Paysera then confirms the payment to
`/api/paysera-callback`, and only then does the order change to "paid". That confirmation can only reach a
website that is online, so on your own computer orders stay "awaiting payment" even after a test payment.
The price is always recalculated on the server from `shop-config.js`, so customers cannot change what they pay.

## Digital files, sent automatically

When a **digital** order is paid, the site makes a print-ready PDF and a phone image (PNG) of every
piece the customer chose, using exactly the words they approved in the preview, and emails them.
For **printed** orders it emails *you* the print-ready PDFs, ready for your printer.

To switch on email, fill in the `SMTP_…`, `MAIL_FROM` and `SHOP_EMAIL` lines in `.env`
(see `.env.example`). Until then the files are saved in `orders/files/<order number>/`.

To make the files for a **paid** order by hand (for an unpaid one it refuses):

```bash
npm run deliver -- LM-261130-AB12CD
```

## Your admin page (orders)

Open **http://localhost:4321/admin** (later: yoursite.com/admin). You sign in with a username (or email address)
and a password. Write the username in `.env`, on the line `ADMIN_USER=`, and set the password once:

```bash
npm run admin-password
```

Restart the site and sign in. On the admin page you see every order, what the customer wrote
for their invitation, where to ship it, how it was paid, and the files. Payment, files and emails each have their
own status. If something didn't work, the order is listed under **Needs your attention** with a **Try again** button.
You can set a paid order to "printing" or "shipped" (with a tracking number), and the customer is emailed automatically.

## Shipping

Printed orders cost €10 shipping per order, added at checkout. Delivery takes 3 to 7 working days.
The countries are listed in `src/shop-config.js` under `shipping`. Add or remove countries there.

## Database

Orders are stored in a SQLite database: one file, `data/shop.db`. There's no database server to run or pay
for. It holds customer details, so it is never uploaded to GitHub (see `.gitignore`).

- **Export to Excel:** the "Export to Excel" button on the admin page.
- **Back up:** the "Back up now" button on the admin page, or `npm run backup`. Copies go to `data/backups/`.
  Putting one back: `npm run restore` (see `DEPLOY.md`).
  Keep a copy somewhere safe too (iCloud or a USB stick).
- When the site goes online, it needs a host with a **permanent disk** for `data/`.

## MANAM, the signature suite (customer photo)

On the order page, MANAM customers upload a photo. It's resized in their browser, shown live in the
arch with their names, and saved privately in `orders/photos/` (never on GitHub). You see it on the
order's admin page, and it's used in the print-ready PDF and the digital files.
Prices: `prices.manam` and `digitalOverrides.manam` in `src/shop-config.js`.

## Putting it online

`npm run dev` is only for your computer. The online shop runs with `npm start` (`server.mjs`): no live reload,
it refuses to start until `.env` is complete, refuses orders it can't charge, and backs up the database every day.
Step-by-step guide for the server: **[DEPLOY.md](DEPLOY.md)**.
