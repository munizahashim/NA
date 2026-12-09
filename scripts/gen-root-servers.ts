/**
 * Regenerates src/lib/bmlt/rootServers.ts from the public BMLT directory.
 *
 * Run: npm run gen:rootservers
 */

import { writeFileSync } from 'node:fs';

const DIRECTORY_URL =
  'https://raw.githubusercontent.com/bmlt-enabled/tomato/master/rootServerList.json';

type Raw = { id: string; name: string; rootURL: string };

const HEADER = `/**
 * Bundled snapshot of the public BMLT root-server directory.
 *
 * BMLT (Basic Meeting List Toolbox) is the open-source meeting database that
 * most NA regions actually run. NA World Services states plainly that it "does
 * not keep a database of in-person NA meetings" — which is why the official app
 * can only link out to regional websites instead of searching them. These
 * servers are where the real meeting data lives.
 *
 * GENERATED FILE — edit scripts/gen-root-servers.ts, then:
 *   npm run gen:rootservers
 *
 * Shipping a snapshot means the very first launch works with no network, and
 * \`refreshRootServers()\` picks up new regions at runtime.
 */

export type RootServer = {
  id: string;
  name: string;
  /** Never has a trailing slash. Append \`/client_interface/json/\`. */
  url: string;
};

export const ROOT_SERVER_DIRECTORY_URL =
  ${JSON.stringify(DIRECTORY_URL)};

export const BUNDLED_ROOT_SERVERS: RootServer[] = [
`;

async function main() {
  const res = await fetch(DIRECTORY_URL);
  if (!res.ok) throw new Error(`directory fetch failed: ${res.status}`);
  const raw: Raw[] = await res.json();

  const servers = raw
    .map((s) => ({ id: s.id, name: s.name, url: s.rootURL.replace(/\/+$/, '') }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const rows = servers
    .map(
      (s) =>
        `  { id: ${JSON.stringify(s.id)}, name: ${JSON.stringify(s.name)}, url: ${JSON.stringify(
          s.url,
        )} },`,
    )
    .join('\n');

  writeFileSync('src/lib/bmlt/rootServers.ts', `${HEADER}${rows}\n];\n`);
  console.log(`wrote ${servers.length} root servers`);
}

void main();
