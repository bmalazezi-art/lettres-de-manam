// Makes (and, if email is set up, sends) the files for one order.
// Usage: npm run deliver -- LM-261130-AB12
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deliverOrder } from '../server/deliver.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env };
if (existsSync(join(root, '.env'))) {
  for (const line of readFileSync(join(root, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const id = process.argv[2];
if (!id) { console.log('Usage: npm run deliver -- <order number>'); process.exit(1); }
deliverOrder(root, env, id)
  .then((r) => { console.log(`${id}: ${r.status}`); for (const f of r.files || []) console.log('  ', f.file); if (r.link) console.log('   guests:', r.link, '\n   replies:', r.repliesLink); })
  .catch((e) => { console.error('Could not deliver:', e.message); process.exit(1); });
