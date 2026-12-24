// Private settings (Paysera password etc.) live in .env, which never goes on the website itself.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export function loadEnv(root) {
  const env = { ...process.env };
  if (existsSync(join(root, '.env'))) {
    for (const line of readFileSync(join(root, '.env'), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !(m[1] in process.env)) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return env;
}
