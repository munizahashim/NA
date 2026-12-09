/**
 * Static server for the exported web build, with SPA fallback.
 *
 * `expo export --platform web` with `output: "single"` emits one index.html and
 * expects the host to serve it for every unknown path. A plain static server
 * 404s on `/meetings`, which makes deep links — and the smoke test — look broken
 * when the app is fine.
 *
 *   node scripts/serve-web.mjs [port] [dir]
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const port = Number(process.argv[2] ?? 8099);
const root = resolve(process.argv[3] ?? 'dist-web');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

/**
 * Hosts the dev proxy may reach, so it is not an open relay.
 *
 * Derived from the bundled root-server list rather than pattern-matched. Guessing
 * at patterns silently 403s legitimate servers — `todayna.org` and `nerna.org`
 * match nothing sensible — which then looks like "no meetings in your area".
 */
function allowedHosts() {
  const hosts = new Set(['raw.githubusercontent.com']);
  try {
    const src = readFileSync(resolve('src/lib/bmlt/rootServers.ts'), 'utf8');
    for (const [, url] of src.matchAll(/url:\s*"([^"]+)"/g)) {
      hosts.add(new URL(url).hostname);
    }
  } catch {
    console.warn('could not read rootServers.ts — proxy will only allow GitHub');
  }
  return hosts;
}

const ALLOWED = allowedHosts();

/**
 * Forwards a BMLT request server-side and adds CORS headers, so the web build can
 * reach directories that do not send `Access-Control-Allow-Origin`. Development
 * only — native builds never use it (see `viaProxy` in src/lib/bmlt/client.ts).
 */
async function proxy(req, res, target) {
  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    res.writeHead(400).end('bad url');
    return;
  }

  if (parsed.protocol !== 'https:' || !ALLOWED.has(parsed.hostname)) {
    res.writeHead(403).end(`host not allowed: ${parsed.hostname}`);
    return;
  }

  try {
    const upstream = await fetch(parsed, {
      headers: { Accept: 'application/json', 'User-Agent': 'anchor-dev-proxy' },
      signal: AbortSignal.timeout(20_000),
    });
    const body = await upstream.text();
    res.writeHead(upstream.status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    });
    res.end(body);
  } catch (err) {
    res.writeHead(502, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(JSON.stringify({ error: String(err) }));
  }
}

createServer((req, res) => {
  const url = decodeURIComponent((req.url ?? '/').split('?')[0]);

  if (url === '/__bmlt') {
    const target = new URL(req.url ?? '', 'http://localhost').searchParams.get('url');
    if (!target) {
      res.writeHead(400).end('missing url');
      return;
    }
    void proxy(req, res, target);
    return;
  }
  // normalize() collapses any `..` so a request cannot escape the build dir.
  const candidate = join(root, normalize(url));

  const file =
    candidate.startsWith(root) && existsSync(candidate) && statSync(candidate).isFile()
      ? candidate
      : join(root, 'index.html');

  res.writeHead(200, {
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    // The service worker and wasm need this for SharedArrayBuffer in some
    // configurations, and it is harmless locally.
    'Cache-Control': 'no-store',
  });
  createReadStream(file).pipe(res);
}).listen(port, () => {
  console.log(`serving ${root} on http://localhost:${port} (SPA fallback on)`);
  console.log(`dev BMLT proxy at /__bmlt — ${ALLOWED.size} hosts allowed`);
});
