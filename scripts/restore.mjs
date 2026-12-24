// Puts a backup back as the shop's database, or only checks one.
//   npm run restore -- --check data/backups/shop-….db     reads the backup from end to end, changes nothing
//   npm run restore -- data/backups/shop-….db             puts it back (stop the shop first)
import { join, dirname, resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { verifyBackup, restoreBackup } from '../server/db.mjs';

const root = process.env.SHOP_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
if (!file || !existsSync(resolve(file))) { console.error('Which backup?  npm run restore -- data/backups/shop-….db'); process.exit(1); }
try {
  if (args.includes('--check')) {
    const r = verifyBackup(resolve(file));
    console.log(`This backup is complete: ${r.orders} order(s).`);
  } else {
    const r = restoreBackup(root, resolve(file));
    console.log(`Restored: ${r.orders} order(s).${r.kept ? ` The database it replaced is kept as ${r.kept}` : ''}\nStart the shop again.`);
  }
} catch (e) { console.error('Not restored: ' + e.message); process.exit(1); }
