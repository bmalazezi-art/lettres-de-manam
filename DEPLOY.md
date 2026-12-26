# Putting the shop online

This is everything needed to move the shop from your computer to a real server.
Do it in order. It takes about an hour the first time.

## 0. Before you buy anything: test it on your computer

```bash
npm start
```

`npm test` checks the whole way from order to payment to files to email with made-up orders (nothing real is sent).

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
| A **Resend** account, with `lettresdemanam.com` verified in it, for sending email | resend.com (see "Email" below) | free up to 100 emails a day |

Netlify, Vercel and similar hosts **won't work**: the shop needs a permanent disk (database, order files) and Chrome (to make the PDFs).

## 2. Point the domain at the server

`lettresdemanam.com` is registered at Hostinger. In its DNS settings there:

- **`@`**: change the existing **A record** (Hostinger's parking page) to your server's IP address. Keep only one A record for `@`.
- **`www`**: leave it as it is; it follows `lettresdemanam.com`.

It can take from a few minutes to a day. Check it with `dig +short lettresdemanam.com`: it should answer your server's IP address.

## 3. Set up the server (once)

Connect from Terminal: `ssh root@YOUR.SERVER.IP`, then run each block:

```bash
apt update && apt upgrade -y
apt install -y git curl rsync unzip ufw debian-keyring debian-archive-keyring apt-transport-https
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
- the email lines, as in "Email" below; `SMTP_PASS` is the Resend API key
- `ADMIN_USER` and `ADMIN_PASSWORD_HASH`: leave them empty; the next command fills them in

Save with `Ctrl+O`, `Enter`, `Ctrl+X`. Then choose the username and the password for `/admin` (a **new** password, at least 16 characters;
nothing appears while you type), lock the file so only the shop can read it, and leave:

```bash
npm run admin-password
chmod 600 .env
exit
```

Only a scrambled form of the password is saved. If you forget it, run the same command again and restart the shop.
If you forget the username, look at the `ADMIN_USER` line in `.env`.

### Email

DigitalOcean blocks the ports Gmail uses for sending (25, 465 and 587) on every Droplet, so the shop sends through
Resend, on port 2587, which is open. Customers' answers still go to `SHOP_EMAIL`, the Gmail inbox.

1. At resend.com: **Domains → Add domain**, `lettresdemanam.com`, region Ireland.
2. Add the records it shows in Hostinger's DNS settings: one MX and one TXT named `send`, one TXT named `resend._domainkey`.
   Leave the existing records alone. They say that nobody may send as `lettresdemanam.com` unless the email is signed,
   and the `resend._domainkey` record is what signs the shop's emails.
3. When the domain shows **Verified**: **API Keys → Create**, permission "Sending access". It is shown only once.
4. In `.env`:

```
SMTP_HOST=smtp.resend.com
SMTP_PORT=2587
SMTP_USER=resend
SMTP_PASS=the API key
MAIL_FROM="Lettres de Manam <orders@lettresdemanam.com>"
```

**Opening before email is ready:** put a line `EMAIL=off` in `.env` instead (only together with `PAYMENTS=off`). Then nobody is
emailed, not even you about a new order, so look in `/admin` every day and write to the customers yourself. The customer keeps
the order number and a private link to their order. Every order waits under "Needs your attention". Once the email lines are filled in,
delete `EMAIL=off`, restart the shop, and press "Send all failed emails again" (first look at which orders that would write to).

## 6. Start it

```bash
cp /home/shop/lettres-de-manam/deploy/lettres-de-manam.service /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now lettres-de-manam
journalctl -u lettres-de-manam -n 30
```

The last lines should say `Lettres de Manam is running`. If they say `The shop did not start`, they list what to fix in `.env`.

Then HTTPS:

```bash
cp /home/shop/lettres-de-manam/deploy/Caddyfile /etc/caddy/Caddyfile
systemctl reload caddy
```

Open `https://lettresdemanam.com`. It should show the shop with the padlock.

Last, the command for later updates:

```bash
install -m 0755 /home/shop/lettres-de-manam/deploy/deploy.sh /usr/local/bin/deploy-manam
```

## Payment by bank transfer

Fill in `accountHolder` and `iban` under `bankTransfer` in `src/shop-config.js`. While Paysera is off, customers then see
the account and get it by email (copied to `SHOP_EMAIL`), and the order waits as "awaiting bank transfer".
When the money is really in your account, open the order in `/admin` and fill in **Confirm the payment**: the amount
that arrived and the bank's transaction number. The files are then made and emailed by themselves. The same transaction
number can never pay for two orders. The status list cannot make an order paid.
If the IBAN is empty, the shop works as described next.

## Opening without payment (PAYMENTS=off)

You can open the shop before Paysera is ready. With `PAYMENTS=off` in `.env`:

1. The customer designs and orders as usual, but is **not** sent to a payment page.
   The page tells them you will write within 24 hours about payment.
2. The customer gets a confirmation email, and you get the order at `SHOP_EMAIL`. Reply to that email to write to the customer.
3. Arrange the payment yourself (bank transfer, cash, etc.).
4. When it's paid: open the order in `/admin` and fill in **Confirm the payment**. The files are then made by themselves.
   Digital customers get them by email. For printed orders, you get the print files.

No files are made before you confirm the payment. Email **must** work in this mode
(`SMTP_…` and `SHOP_EMAIL`), or the shop refuses to start, since that's how you hear about orders
(unless you choose `EMAIL=off`, see "Email" above).

**Adding Paysera later:** change the sentences about paying in `src/terms.html` (part 3) and `src/privacy.html` (Payments), which now say
that nobody pays on the website. Then fill in `PAYSERA_PROJECT_ID` and `PAYSERA_PASSWORD`, delete the `PAYMENTS=off` line,
then `systemctl restart lettres-de-manam`. From then on customers pay on the website. Do step 7 below first with `PAYSERA_TEST=1`.

## 7. Test one order from start to finish (still PAYSERA_TEST=1)

In your Paysera project, turn on **Allow test payments**. Both ways Paysera can protect its messages work:
signatures (the default) and "encryption mode".

1. Order a **digital** suite and pay with Paysera's test payment.
2. Open `/admin`: the order should say **Paid** and **TEST**, then **Files made** and **Email accepted**, and end as `delivered`.
   If it stays "Not paid", Paysera's message did not get through: look for `payment_message_refused` in the log (see "The log").
3. The email with the PDF and PNG should arrive. Open its private link too, and download a file there.
4. Do the same with a **printed** suite: you should get the print email at `SHOP_EMAIL`.

## 8. Go live

In `.env` set `PAYSERA_TEST=0`, then `systemctl restart lettres-de-manam`.
From now on a test payment never pays for an order; it shows up under "Needs your attention".
Then place one **real** small order yourself, pay it, and refund it in Paysera.

## Updating the shop later

The same way as Gjej Portier:

1. On your Mac: commit and push to `main`.
2. On the server:

   ```bash
   ssh root@YOUR.SERVER.IP
   deploy-manam
   ```

`deploy-manam` shows what is new, makes a backup of the orders, gets the new version from GitHub, installs packages only if they
changed, restarts the shop and checks that it answers. If a step fails before the restart, it puts the old version back by itself.
The shop is away for a few seconds; a restart waits up to a minute for files being made, and any that take longer are made again.

**Going back:** `deploy-manam <commit>`. Every update prints the commit to go back to.

Make changes on your Mac, never in the files on the server (only `.env` lives there): the command stops if it finds any.

If the database's structure has changed, the shop updates it by itself at the start, after first saving a copy
(`data/backups/before-update-….db`). Going back to a version from before such a change also needs that copy put back
(see "Putting a backup back").

If the command says that one of these files is different from the one in use, install the new one:

```bash
cd /home/shop/lettres-de-manam
cp deploy/lettres-de-manam.service /etc/systemd/system/ && systemctl daemon-reload && systemctl restart lettres-de-manam
cp deploy/Caddyfile /etc/caddy/Caddyfile && systemctl reload caddy
install -m 0755 deploy/deploy.sh /usr/local/bin/deploy-manam
```

## Every day: what to look at in /admin

**Needs your attention** at the top lists everything that needs a person, with the reason:

| It says | What to do |
|---|---|
| The files could not be made | Open the order, press **Try again**. The payment stays; the customer never pays twice. |
| Email not sent | Read the reason (a mistyped address, a wrong SMTP password), fix it, press **Try again**. |
| The email may or may not have arrived | The line broke while sending. Ask the customer first, then **Try again**, or say that you sent it yourself. |
| A payment does not match the total | Look at it in Paysera. If it is right, confirm it by hand. |
| A second payment arrived | The customer may have paid twice: refund one of them in Paysera or at your bank. |
| Little disk space, or the backup failed | See "The log", and make room on the server. |

The shop tries by itself first: files 3 times within about 6 minutes, emails 5 times within about 3 hours.

**Refunds:** first send the money back in Paysera or at your bank, then write it down on the order under **Refund**.
The shop itself never moves money. After a full refund the customer's downloads and letter close.

## The log

```bash
journalctl -u lettres-de-manam -o cat -n 200 | grep -E '"level":"(warn|error)"'
```

One line per event, for example `payment_message_refused`, `files_failed`, `email_failed`, `admin_wrong_sign_in`, `request_failed`.
Orders are named by their number only: no passwords, addresses, links or bank details are written there.

## Backups

- The server saves a copy of the database every day in `data/backups/`, reads it back to check it, and keeps 30 days.
- That copy is on the same server, so **also copy it to your Mac** once a week:
  `sh deploy/pull-backup.sh shop@YOUR.SERVER.IP` (run on your Mac, in the project folder).
- Turn on your host's own backups too (Hetzner: "Backups", about €1 a month).

### Putting a backup back

```bash
su - shop -c "cd lettres-de-manam && ls -t data/backups | head"
su - shop -c "cd lettres-de-manam && npm run restore -- --check data/backups/shop-THE-DATE.db"
systemctl stop lettres-de-manam
su - shop -c "cd lettres-de-manam && npm run restore -- data/backups/shop-THE-DATE.db"
systemctl start lettres-de-manam
```

`--check` only reads the backup. The restore refuses to run while the shop is running, refuses a damaged backup, and keeps the
database it replaces as `data/replaced-….db`, so it can be undone. Payments and orders from after the backup are not in it:
compare with Paysera and your bank, and confirm missing payments by hand. The database does not hold customers' photos or the
finished files; those are in `orders/`, which `pull-backup.sh` copies too. Lost files can be made again with one press, photos cannot.
Delete `replaced-….db` once all is well: the privacy clean-up does not reach into it.

Practise this once before you open, and again every few months.

## Safety, already built in

- Prices are always recalculated on the server, so customers can't change what they pay.
- An order is only "paid" when Paysera's own signed message arrives (checked with Paysera's public key), or when you confirm it in `/admin`.
  The page a customer returns to proves nothing. Repeated messages never deliver twice or move an order back.
- Once `PAYSERA_TEST=0`, test payments never count as paid.
- No files are made for an unpaid order: the database itself refuses it.
- Payment, files and email are tracked apart. If one fails, the others stay as they are.
- Customers open their order with a long random private link, never with the order number. Guests' links are random too.
- `/admin`: needs your username and password. The password is stored scrambled, 10 wrong tries lock that address for 15 minutes, and you are signed out after
  2 hours without use (12 hours at most). Forms from other websites are refused.
- `.env`, `data/` and `orders/` are never sent to GitHub and never served on the website.

## Before you open: the last check

- [ ] `src/shop-config.js`: `bankTransfer` (account holder, IBAN) and `legal` are filled in
- [ ] `src/privacy.html`: no `[SQUARE BRACKETS]` left
- [ ] `npm test` passes on the server
- [ ] `/admin` opens with the new username and password, from your phone too
- [ ] one digital and one printed test order went all the way, and the PDFs look right **printed on paper**
- [ ] the emails arrive at a Gmail and at another address, and not in spam
- [ ] a backup was made, checked with `--check`, and put back once
- [ ] `sh deploy/pull-backup.sh` works from your Mac
- [ ] with Paysera: "Allow test payments" is off, `PAYSERA_TEST=0`, and one real payment was made and refunded
- [ ] without Paysera: one real bank transfer was confirmed in `/admin`
