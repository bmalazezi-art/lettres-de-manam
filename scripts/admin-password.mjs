// Sets the username and password for /admin. Only a scrambled form is written to .env (ADMIN_PASSWORD_HASH);
// the password itself is not saved anywhere, so keep it in your password manager.
//   npm run admin-password
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from '../server/auth.mjs';

const file = join(process.env.SHOP_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'), '.env');
if (!existsSync(file)) { console.error('There is no .env file yet. Make it first:  cp .env.example .env'); process.exit(1); }

const quiet = new Writable({ write: (c, e, done) => done() }); // what you type is not shown
const rl = createInterface({ input: process.stdin, output: quiet, terminal: Boolean(process.stdin.isTTY) });
const lines = rl[Symbol.asyncIterator]();
const ask = async (q) => { process.stdout.write(q); const { value } = await lines.next(); process.stdout.write('\n'); return String(value || ''); };

// The username first. Enter keeps the one that is there.
const text = readFileSync(file, 'utf8');
const old = ((text.match(/^\s*ADMIN_USER\s*=(.*)$/m) || [])[1] || '').trim().replace(/^(["'])(.*)\1$/, '$2');
const user = (await ask(`Username for /admin, one word or an email address${old ? ` (press Enter to keep "${old}")` : ''}: `)).trim() || old;
if (!/^[\w.@+-]{3,100}$/.test(user)) { console.error('Use at least 3 letters or numbers, without spaces. Nothing was changed.'); process.exit(1); }
console.log('Username: ' + user);

const one = await ask('New admin password (at least 16 characters; nothing appears while you type): ');
if (one.length < 16) { console.error('Too short: use at least 16 characters. Nothing was changed.'); process.exit(1); }
if (one !== await ask('The same password again: ')) { console.error('The two are not the same. Nothing was changed.'); process.exit(1); }
rl.close();

const kept = text.split('\n').filter((l) => !/^\s*ADMIN_(USER|PASSWORD|PASSWORD_HASH)\s*=/.test(l)).join('\n').replace(/\n*$/, '\n');
writeFileSync(file + '.new', `${kept}ADMIN_USER=${user}\nADMIN_PASSWORD_HASH=${await hashPassword(one)}\n`, { mode: 0o600 });
renameSync(file + '.new', file);
console.log('Saved in .env. Restart the shop; everyone who was signed in must sign in again.');
