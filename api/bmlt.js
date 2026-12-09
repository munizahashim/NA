// Vercel serverless CORS proxy for the web build. Mirrors the dev proxy in
// scripts/serve-web.mjs. Native apps never use it (see viaProxy in
// src/lib/bmlt/client.ts). Allowlist is derived from rootServers.ts so it is not
// an open relay and does not silently 403 legitimate servers.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

function allowedHosts() {
  const hosts = new Set(['raw.githubusercontent.com']);
  try {
    const src = readFileSync(join(process.cwd(), 'src/lib/bmlt/rootServers.ts'), 'utf8');
    for (const [, url] of src.matchAll(/url:\s*"([^"]+)"/g)) hosts.add(new URL(url).hostname);
  } catch {
    // only GitHub allowed if the list cannot be read
  }
  return hosts;
}

const ALLOWED = allowedHosts();

export default async function handler(req, res) {
  const target = req.query.url;
  let parsed;
  try {
    parsed = new URL(Array.isArray(target) ? target[0] : target);
  } catch {
    return res.status(400).send('bad url');
  }
  if (parsed.protocol !== 'https:' || !ALLOWED.has(parsed.hostname)) {
    return res.status(403).send(`host not allowed: ${parsed.hostname}`);
  }
  try {
    const upstream = await fetch(parsed, {
      headers: { Accept: 'application/json', 'User-Agent': 'anchor-web-proxy' },
      signal: AbortSignal.timeout(20_000),
    });
    const body = await upstream.text();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 's-maxage=300');
    return res.status(upstream.status).send(body);
  } catch (err) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.status(502).json({ error: String(err) });
  }
}
