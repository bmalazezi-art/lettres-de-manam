// Makes a dated copy of the orders database in data/backups/.  Run:  npm run backup
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, backupDb } from '../server/db.mjs';
openDb(join(dirname(fileURLToPath(import.meta.url)), '..'));
console.log('Backup saved:', backupDb());
