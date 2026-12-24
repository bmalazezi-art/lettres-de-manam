// Makes a dated copy of the orders database in data/backups/, checks it, and keeps the last 30.  Run:  npm run backup
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, backupDb, pruneBackups, verifyBackup } from '../server/db.mjs';
openDb(join(dirname(fileURLToPath(import.meta.url)), '..'));
const file = backupDb();
console.log(`Backup saved and checked: ${file} (${verifyBackup(file).orders} orders)`);
const removed = pruneBackups(30);
if (removed) console.log(`${removed} old backup(s) removed.`);
