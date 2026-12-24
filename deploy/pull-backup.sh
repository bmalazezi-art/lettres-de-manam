#!/bin/sh
# Run this ON YOUR MAC (not on the server) to copy the shop's backups and order files to your computer.
# Keep that copy in iCloud or on a USB stick too. Usage:  sh deploy/pull-backup.sh shop@YOUR.SERVER.IP
set -e
SERVER="${1:?Usage: sh deploy/pull-backup.sh shop@YOUR.SERVER.IP}"
DEST="$HOME/Documents/Lettres de Manam backups"
mkdir -p "$DEST"
rsync -av "$SERVER:lettres-de-manam/data/backups/" "$DEST/database/"
rsync -av "$SERVER:lettres-de-manam/orders/" "$DEST/orders/"
echo "Saved in: $DEST"
