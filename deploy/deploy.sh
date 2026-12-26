#!/usr/bin/env bash
# Puts the newest version from GitHub on the live shop. Runs ON THE SERVER, the same way as deploy-gjej.
#
#   sudo deploy-manam              the newest version of main
#   sudo deploy-manam <commit>     one specific version (use this to go back)
#
# Install it once:  install -m 0755 /home/shop/lettres-de-manam/deploy/deploy.sh /usr/local/bin/deploy-manam
set -Eeuo pipefail

APP=/home/shop/lettres-de-manam
SERVICE=lettres-de-manam

fail() { echo "ERROR: $*" >&2; exit 1; }
[[ $EUID -eq 0 ]] || exec sudo "$0" "$@"
[[ -d "$APP/.git" ]] || fail "$APP is not set up yet; see DEPLOY.md."
exec 9> /run/lock/deploy-manam.lock
flock -n 9 || fail "Another update is running."

OWNER="$(stat -c %U "$APP")"
cd "$APP"
as_owner() { sudo -u "$OWNER" -H "$@"; }
answers() { # waits until the shop answers, at most half a minute
  local port; port="$(sed -n 's/^[[:space:]]*PORT[[:space:]]*=[[:space:]]*\([0-9]\{1,5\}\)[[:space:]]*$/\1/p' .env | tail -1)"
  for _ in $(seq 1 30); do
    if [[ "$(curl -s --max-time 3 "http://127.0.0.1:${port:-4321}/healthz" || true)" == ok ]]; then return 0; fi
    sleep 1
  done
  return 1
}
install_packages() { as_owner npm ci --no-audit --no-fund --loglevel=error; as_owner npx puppeteer browsers install chrome > /dev/null; }

[[ -z "$(as_owner git status --porcelain --untracked-files=no)" ]] || fail "Files were changed on the server itself. Make changes on your Mac and push them. To see them:  cd $APP && git status"
previous="$(as_owner git rev-parse HEAD)"

echo "== Fetching from GitHub"
as_owner git fetch --quiet origin
target="$(as_owner git rev-parse --verify --quiet "${1:-origin/main}^{commit}")" || fail "Unknown version: ${1:-origin/main}"
echo "   Now:  ${previous:0:7}"
echo "   New:  ${target:0:7}"
if [[ "$previous" == "$target" ]]; then echo "   Already up to date. Restarting only."; fi
as_owner git log --format='   + %h %s' "$previous..$target"

echo "== Backup of the orders"
as_owner npm run --silent backup

# From here until the new version starts, a failed step puts everything back as it was.
packages=no
as_owner git diff --quiet "$previous" "$target" -- package-lock.json || packages=yes
go_back() {
  trap - ERR
  echo "Update stopped: a step above failed. Putting the old version back." >&2
  as_owner git checkout --quiet --detach "$previous"
  if [[ $packages == yes ]]; then install_packages || true; fi
  systemctl restart "$SERVICE" || true
  if answers; then echo "The old version (${previous:0:7}) is running again." >&2; else echo "WARNING: the shop does not answer. Look at:  journalctl -u $SERVICE -n 30" >&2; fi
  exit 1
}
trap go_back ERR

echo "== Updating the code"
# The shop only has to be off for longer when its packages change.
if [[ $packages == yes ]]; then systemctl stop "$SERVICE"; fi
as_owner git checkout --quiet --detach "$target"
if [[ $packages == yes ]]; then echo "== Packages"; install_packages; fi
trap - ERR

echo "== Restarting the shop (waits up to a minute for files being made)"
systemctl restart "$SERVICE"
health=down
if answers; then health=ok; fi

for pair in "deploy/lettres-de-manam.service:/etc/systemd/system/lettres-de-manam.service" "deploy/Caddyfile:/etc/caddy/Caddyfile" "deploy/deploy.sh:/usr/local/bin/deploy-manam"; do
  if [[ -f "${pair#*:}" ]] && ! cmp -s "${pair%%:*}" "${pair#*:}"; then echo "NOTE: ${pair%%:*} is different from the one in use (${pair#*:}). See \"Updating the shop later\" in DEPLOY.md."; fi
done

echo
if [[ $health != ok ]]; then
  echo "WARNING: the shop does not answer. Look at the last lines:  journalctl -u $SERVICE -n 30" >&2
  echo "Go back with:  sudo deploy-manam ${previous:0:7}" >&2
  exit 1
fi
echo "Done: ${target:0:7} is live, and the shop answers."
if [[ "$previous" != "$target" ]]; then echo "Go back with:  sudo deploy-manam ${previous:0:7}"; fi
