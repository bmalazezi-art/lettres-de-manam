// Local preview server. Rebuilds and refreshes the browser whenever a page or design changes.
// On the real server use server.mjs instead (npm start).
import { createServer } from 'node:http';
import { watch } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from './build.mjs';
import { createApp, loadEnv } from './server/app.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const env = loadEnv(root);
const port = Number(env.PORT) || 4321;
const clients = new Set();
// Only the top page listens for changes: pages inside phone previews (iframes) would otherwise use up the browser's connections.
const reloadScript = `<script>if (window === top) new EventSource('/__reload').onmessage = () => location.reload();</script>`;

function rebuild() {
  try {
    build();
    for (const res of clients) res.write('data: reload\n\n');
    console.log(new Date().toLocaleTimeString(), 'updated');
  } catch (err) {
    console.error('Build failed:', err.message);
  }
}
rebuild();

let timer;
for (const dir of ['src', 'designs']) {
  watch(join(root, dir), { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(rebuild, 120); });
}

const app = createApp({
  root, env, port, production: false, htmlExtra: reloadScript,
  onExtraRoute(req, res, url) {
    if (url !== '/__reload') return false;
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return true;
  }
});

createServer(app).listen(port, () => {
  console.log(`\n  Lettres de Manam is running at  http://localhost:${port}\n  Leave this window open. Press Ctrl+C to stop.\n`);
});
