# Putting the shop online

This is everything needed to move the shop from your computer to a real server.
Do it in order. It takes about an hour the first time.

## 0. Before you buy anything: test it on your computer

```bash
npm start
```

`npm start` runs the shop exactly as it will run online. It **refuses to start** until `.env` is ready,
and tells you which lines are missing. (`npm run dev` is still the one to use while you design.)

To try it on your computer before `.env` is complete:

```bash
ALLOW_UNSAFE_START=1 SITE_URL=http://localhost:4321 HOST=127.0.0.1 npm start
```

## 1. What you need

| What | Where | About |
|---|---|---|
| A server (VPS) with **Ubuntu 24.04**, 2 GB RAM or more | Hetzner (CX22), DigitalOcean, Contabo | €4–6 a month |
| A domain, e.g. `lettresdemanam.com` | Namecheap, Cloudflare, Porkbun | €10 a year |
| Paysera Checkout project | paysera-ks.com → Checkout | free to open |
| A Gmail **app password** for `lettresdemanam@gmail.com` | Google Account → Security → 2-Step Verification → App passwords | free |

Netlify, Vercel and similar hosts **won't work**: the shop needs a permanent disk (database, order files) and Chrome (to make the PDFs).

## 2. Point the domain at the server

At your domain company, add two **A records** with the server's IP address: one for `@` and one for `www`.

## 3. Set up the server (once)

Connect from Terminal: `ssh root@YOUR.SERVER.IP`, then run each block:

```bash
apt update && apt upgrade -y
apt install -y git curl rsync ufw debian-keyring debian-archive-keyring apt-transport-https
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

Node.js 22:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs
```

Caddy (HTTPS):

```bash
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
apt update && apt install -y caddy
```

A separate user for the shop (it never runs as root):

```bash
adduser --disabled-password --gecos "" shop
```

## 4. Put the shop on the server

```bash
su - shop
git clone https://github.com/bmalazezi-art/lettres-de-manam.git
cd lettres-de-manam
git checkout main
npm ci
exit
```

Chrome's system libraries, for the PDFs (as root):

```bash
cd /home/shop/lettres-de-manam && npx --yes puppeteer browsers install chrome --install-deps
su - shop -c "cd lettres-de-manam && npx puppeteer browsers install chrome"
```

## 5. The `.env` file on the server

```bash
su - shop
cd lettres-de-manam
cp .env.example .env
nano .env
```

Fill in every line:

- `PAYMENTS=off` to open **without online payment** first (see "Opening without payment" below).
  Then `PAYSERA_…` can stay empty.
- `PAYSERA_PROJECT_ID`, `PAYSERA_PASSWORD`: from Paysera (once you have them)
- `PAYSERA_TEST=1` for now
- `SITE_URL=https://lettresdemanam.com` (your real domain, with https)
- `SMTP_PASS`: the Gmail app password
- `ADMIN_PASSWORD`: a **new**, long password (at least 16 characters), not the one from your computer

Save with `Ctrl+O`, `Enter`, `Ctrl+X`. Then lock it so only the shop can read it, and leave:

```bash
chmod 600 .env
exit
```

## 6. Start it

```bash
cp /home/shop/lettres-de-manam/deploy/lettres-de-manam.service /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now lettres-de-manam
journalctl -u lettres-de-manam -n 30
```

The last lines should say `Lettres de Manam is running`. If they say `The shop did not start`, they list what to fix in `.env`.

Then HTTPS (change the domain in the file first if it isn't lettresdemanam.com):

```bash
nano /home/shop/lettres-de-manam/deploy/Caddyfile
cp /home/shop/lettres-de-manam/deploy/Caddyfile /etc/caddy/Caddyfile
systemctl reload caddy
```

Open `https://lettresdemanam.com`. It should show the shop with the padlock.

## Payment by bank transfer

Fill in `accountHolder` and `iban` under `bankTransfer` in `src/shop-config.js`. While Paysera is off, customers then see
the account and get it by email (copied to `SHOP_EMAIL`), and the order waits as "awaiting bank transfer".
When the money arrives, set the order to **paid** in `/admin`, save, then press **Make the files**.
If the IBAN is empty, the shop works as described next.

## Opening without payment (PAYMENTS=off)

You can open the shop before Paysera is ready. With `PAYMENTS=off` in `.env`:

1. The customer designs and orders as usual, but is **not** sent to a payment page.
   The page tells them you will write within 24 hours about payment.
2. The customer gets a confirmation email, and you get the order at `SHOP_EMAIL`. Reply to that email to write to the customer.
3. Arrange the payment yourself (bank transfer, cash, etc.).
4. When it's paid: open the order in `/admin`, set it to **paid**, save, then press **Make the files**.
   Digital customers then get their files by email. For printed orders, you get the print files.

Nothing is made or sent before you mark an order paid. Email **must** work in this mode
(`SMTP_…` and `SHOP_EMAIL`), or the shop refuses to start, since that's how you hear about orders.

**Adding Paysera later:** fill in `PAYSERA_PROJECT_ID` and `PAYSERA_PASSWORD`, delete the `PAYMENTS=off` line,
then `systemctl restart lettres-de-manam`. From then on customers pay on the website. Do step 7 below first with `PAYSERA_TEST=1`.

## 7. Test one order from start to finish (still PAYSERA_TEST=1)

1. Order a **digital** suite and pay with Paysera's test payment.
2. Open `/admin`: the order should say `paid (TEST payment)`, then `delivered`.
3. The email with the PDF and PNG should arrive.
4. Do the same with a **printed** suite: you should get the print email at `SHOP_EMAIL`.

## 8. Go live

In `.env` set `PAYSERA_TEST=0`, then `systemctl restart lettres-de-manam`.
From now on, test payments are refused and marked `CHECK: test payment on the live shop`.

## Updating the shop later

When new work is on GitHub's `main` branch:

```bash
su - shop -c "cd lettres-de-manam && git pull && npm ci"
systemctl restart lettres-de-manam
```

## Backups

- The server saves a copy of the database every day in `data/backups/` and keeps 30 days.
- That copy is on the same server, so **also copy it to your Mac** once a week:
  `sh deploy/pull-backup.sh shop@YOUR.SERVER.IP` (run on your Mac, in the project folder).
- Turn on your host's own backups too (Hetzner: "Backups", about €1 a month).

## Safety, already built in

- Prices are always recalculated on the server, so customers can't change what they pay.
- An order is only "paid" when Paysera's signed confirmation arrives. Repeated confirmations never deliver twice or move an order back.
- Once `PAYSERA_TEST=0`, test payments never count as paid.
- `/admin`: 10 wrong passwords lock that address for 15 minutes. Forms from other websites are refused.
- `.env`, `data/` and `orders/` are never sent to GitHub and never served on the website.
