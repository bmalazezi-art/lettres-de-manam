// Makes a dated copy of the orders database in data/backups/ and keeps the last 30.  Run:  npm run backup
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, backupDb, pruneBackups } from '../server/db.mjs';
openDb(join(dirname(fileURLToPath(import.meta.url)), '..'));
console.log('Backup saved:', backupDb());
const removed = pruneBackups(30);
if (removed) console.log(`${removed} old backup(s) removed.`);
