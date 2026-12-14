// Shows which orders' personal wording is due to be deleted (see server/cleanup.mjs).
//   npm run cleanup             only shows the list, deletes nothing
//   npm run cleanup -- --now    deletes what is due, for good
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanupPlan, runCleanup } from '../server/cleanup.mjs';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const show = (list) => list.forEach(({ order, due }) => console.log(`  ${order.id}  ${order.suite || ''}  due ${new Date(due).toISOString().slice(0, 10)}`));
const plan = cleanupPlan(root);
console.log(plan.due.length ? 'Due now:' : 'Nothing is due now.'); show(plan.due);
if (plan.soon.length) { console.log('In the next 14 days:'); show(plan.soon); }
if (process.argv.includes('--now')) {
  const r = runCleanup(root);
  console.log(`Cleaned ${r.done.length} order(s) and ${r.backups} backup(s).`);
  r.problems.forEach((p) => console.error('Problem:', p));
  if (r.problems.length) process.exit(1);
} else if (plan.due.length) console.log('Nothing was deleted. Add  -- --now  to delete what is due.');
