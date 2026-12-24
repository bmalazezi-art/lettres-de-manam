// Makes (and, if email is set up, sends) the files for one paid order.
// Usage: npm run deliver -- LM-261130-AB12CD
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deliverOrder } from '../server/deliver.mjs';
import { loadEnv } from '../server/env.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const id = process.argv[2];
if (!id) { console.log('Usage: npm run deliver -- <order number>'); process.exit(1); }
try {
  const r = await deliverOrder(root, loadEnv(root), id);
  console.log(`${id}: ${r.status} · files: ${r.pdfStatus} · email: ${r.emailStatus}`);
  for (const f of r.files) console.log('  ', f.file);
  if (r.link) console.log('   guests:', r.link);
  for (const p of r.problems) console.error('   problem:', p);
  process.exit(r.problems.length ? 1 : 0);
} catch (e) { console.error('Could not deliver:', e.message); process.exit(1); }
