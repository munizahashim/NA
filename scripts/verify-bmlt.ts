/**
 * Live check of the BMLT client against real root servers.
 *
 * Run: npm run verify:bmlt
 *
 * This hits the public internet on purpose. It is not a unit test — it exists so
 * that a change to the routing, the query builder or the normaliser gets caught
 * against the actual API rather than against a fixture that has drifted.
 *
 * It also asserts the two API facts the client depends on, because both were
 * discovered the hard way and both fail silently if they regress:
 *   - `formats[]` needs numeric server-local ids, not format codes
 *   - `GetCoverageArea` is trustworthy where `centerLatitude` is not
 */

import {
  distanceToBboxKm,
  fetchServerProfile,
  routeServers,
  searchNearby,
  searchText,
  type ServerProfile,
} from '../src/lib/bmlt/client';
import { BUNDLED_ROOT_SERVERS } from '../src/lib/bmlt/rootServers';
import { fallbackLabel, FORMAT_FILTERS } from '../src/lib/bmlt/formats';
import { formatMinute, WEEKDAY_SHORT, type Meeting } from '../src/lib/bmlt/types';

let failures = 0;

function check(name: string, pass: boolean, detail = '') {
  if (!pass) failures += 1;
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

function summarize(m: Meeting): string {
  const where =
    m.venue === 'virtual' ? 'online' : [m.locationName, m.city].filter(Boolean).join(', ') || '?';
  const dist = m.distanceKm === null ? '' : ` ${m.distanceKm.toFixed(1)}km`;
  return `${WEEKDAY_SHORT[m.weekday]} ${formatMinute(m.startMinute)}  ${m.name} — ${where}${dist}`;
}

const PROBE_NAMES = [
  'Southeastern Zonal Forum',
  'NA Australia',
  'Western States Zonal Forum',
  'New England',
  'Ohio Region',
  'NA Colorado',
  'Aotearoa New Zealand Region',
  'Wisconsin Region',
  'Greater New York Server',
];

const ATLANTA = { latitude: 33.749, longitude: -84.388 };
const AUCKLAND = { latitude: -36.848, longitude: 174.763 };

async function main() {
  console.log('\n1. server profiles (coverage box + format table)');

  const probes = BUNDLED_ROOT_SERVERS.filter((s) => PROBE_NAMES.includes(s.name));
  const settled = await Promise.allSettled(probes.map((s) => fetchServerProfile(s)));
  const profiles: ServerProfile[] = settled
    .filter((r): r is PromiseFulfilledResult<ServerProfile> => r.status === 'fulfilled')
    .map((r) => r.value);

  for (const p of profiles) {
    const box = p.bbox
      ? `lat ${p.bbox.minLat.toFixed(1)}..${p.bbox.maxLat.toFixed(1)}  lon ${p.bbox.minLon.toFixed(1)}..${p.bbox.maxLon.toFixed(1)}`
      : 'no coverage box';
    console.log(`     ${p.name.padEnd(30)} ${String(Object.keys(p.formats).length).padStart(3)} formats  ${box}`);
  }

  check('profiles fetched', profiles.length >= probes.length / 2, `${profiles.length}/${probes.length}`);
  check('most servers publish a coverage box',
    profiles.filter((p) => p.bbox).length >= profiles.length / 2,
    `${profiles.filter((p) => p.bbox).length}/${profiles.length}`);
  check('servers publish a format table', profiles.every((p) => Object.keys(p.formats).length > 0));

  if (profiles.length === 0) {
    console.log('\nno servers reachable — aborting\n');
    process.exitCode = 1;
    return;
  }

  console.log('\n2. routing by coverage box');
  const forAtlanta = routeServers(profiles, ATLANTA, 3);
  const forAuckland = routeServers(profiles, AUCKLAND, 3);
  console.log(`     Atlanta  -> ${forAtlanta.map((s) => s.name).join(', ')}`);
  console.log(`     Auckland -> ${forAuckland.map((s) => s.name).join(', ')}`);

  check('Atlanta routes to a US south-east server first',
    /Southeastern|Volunteer/.test(forAtlanta[0]?.name ?? ''), forAtlanta[0]?.name);
  check('Auckland routes to a Pacific server first',
    /Aotearoa|Australia/.test(forAuckland[0]?.name ?? ''), forAuckland[0]?.name);
  check('Auckland does not route to a US-only region first',
    !/Ohio|Wisconsin|New England|Colorado/.test(forAuckland[0]?.name ?? ''), forAuckland[0]?.name);

  const sezf = profiles.find((p) => p.name === 'Southeastern Zonal Forum');
  if (sezf?.bbox) {
    check('point inside coverage box scores 0 km', distanceToBboxKm(ATLANTA, sezf.bbox) === 0);
    check('far point scores a large distance', distanceToBboxKm(AUCKLAND, sezf.bbox) > 5000);
  }

  console.log('\n3. nearby search (Atlanta, 25 km)');
  const nearby = await searchNearby(profiles, { origin: ATLANTA, radiusKm: 25 });
  console.log(`     queried: ${nearby.sourcesQueried.join(', ') || 'none'}`);
  if (nearby.sourcesFailed.length) {
    console.log(`     failed:  ${nearby.sourcesFailed.map((f) => `${f.server} (${f.reason})`).join(', ')}`);
  }
  console.log(`     ${nearby.meetings.length} meetings`);
  console.log(nearby.meetings.slice(0, 6).map((m) => `       ${summarize(m)}`).join('\n'));

  check('found meetings near a major city', nearby.meetings.length > 0);
  check('sorted nearest-first',
    nearby.meetings.map((m) => m.distanceKm ?? Infinity).every((d, i, a) => i === 0 || a[i - 1] <= d));
  check('radius respected',
    nearby.meetings.every((m) => m.distanceKm === null || m.distanceKm <= 25 * 1.05));
  check('unique keys', new Set(nearby.meetings.map((m) => m.key)).size === nearby.meetings.length);
  check('weekday in 0-6', nearby.meetings.every((m) => m.weekday >= 0 && m.weekday <= 6));
  check('start minute in range', nearby.meetings.every((m) => m.startMinute >= 0 && m.startMinute < 1440));
  check('in-person meetings have somewhere to go',
    nearby.meetings.filter((m) => m.venue === 'in_person').every((m) => m.address || m.locationName));
  check('online meetings have a way to join',
    nearby.meetings
      .filter((m) => m.venue !== 'in_person')
      .every((m) => m.virtualLink || m.phoneNumber || m.virtualInfo));
  console.log(`     venue types: ${[...new Set(nearby.meetings.map((m) => m.venue))].join(', ')}`);

  console.log('\n4. weekday filter');
  const wed = await searchNearby(profiles, { origin: ATLANTA, radiusKm: 40, weekdays: [3] });
  check('returns only Wednesday',
    wed.meetings.length > 0 && wed.meetings.every((m) => m.weekday === 3),
    `${wed.meetings.length} meetings`);

  console.log('\n5. world-id format filter — the one that used to silently do nothing');

  /** Every local code that maps to a world id, across all profiled servers. */
  const codesForWorldId = (worldId: string) =>
    new Set(profiles.flatMap((p) => (p.byWorldId[worldId] ?? []).map((e) => e.code)));

  console.log(
    `     world id BEG maps to local codes: ${[...codesForWorldId('BEG')].join(', ') || 'none'}`,
  );
  check('BEG resolves to different codes on different servers, as expected',
    codesForWorldId('BEG').size > 1, [...codesForWorldId('BEG')].join(','));

  const unfiltered = await searchNearby(profiles, { origin: ATLANTA, radiusKm: 40 });

  for (const worldId of ['BEG', 'WCHR', 'W']) {
    const filtered = await searchNearby(profiles, { origin: ATLANTA, radiusKm: 40, worldIds: [worldId] });
    const accepted = codesForWorldId(worldId);
    const label = FORMAT_FILTERS.find((f) => f.worldId === worldId)?.label ?? worldId;

    console.log(
      `     ${label.padEnd(18)} ${String(filtered.meetings.length).padStart(4)} of ${unfiltered.meetings.length}` +
        (filtered.unsupportedFilters.length
          ? `   (not published by: ${filtered.unsupportedFilters.map((u) => u.server).join(', ')})`
          : ''),
    );

    check(`${label}: narrows the result set`,
      filtered.meetings.length > 0 && filtered.meetings.length < unfiltered.meetings.length,
      `${filtered.meetings.length} < ${unfiltered.meetings.length}`);
    check(`${label}: every result carries a code for that world id`,
      filtered.meetings.every((m) => m.formats.some((c) => accepted.has(c))));
  }

  console.log('\n6. multiple filters combine as AND');
  const both = await searchNearby(profiles, {
    origin: ATLANTA,
    radiusKm: 40,
    worldIds: ['BEG', 'OPEN'],
  });
  const begCodes = codesForWorldId('BEG');
  const openCodes = codesForWorldId('OPEN');
  console.log(`     newcomer AND open: ${both.meetings.length} meetings`);
  check('results satisfy both filters',
    both.meetings.every(
      (m) => m.formats.some((c) => begCodes.has(c)) && m.formats.some((c) => openCodes.has(c)),
    ));

  console.log('\n7. unknown world id is reported, not silently ignored');
  const bogus = await searchNearby(profiles, {
    origin: ATLANTA,
    radiusKm: 40,
    worldIds: ['NOT_A_REAL_WORLD_ID'],
  });
  check('no meetings returned', bogus.meetings.length === 0);
  check('caller is told which servers could not honour it', bogus.unsupportedFilters.length > 0,
    `${bogus.unsupportedFilters.length} server(s)`);

  console.log('\n8. venue filter (virtual)');
  const virtual = await searchNearby(profiles, { origin: ATLANTA, radiusKm: 60, venues: ['virtual'] });
  check('excludes plain in-person', virtual.meetings.every((m) => m.venue !== 'in_person'),
    `${virtual.meetings.length} meetings`);

  console.log('\n9. text search');
  const text = await searchText(profiles.slice(0, 3), { text: 'Serenity' });
  check('returns something', text.meetings.length > 0, `${text.meetings.length} meetings`);
  console.log(text.meetings.slice(0, 3).map((m) => `       ${summarize(m)}`).join('\n'));

  console.log('\n10. format labelling');
  const codes = [...new Set(nearby.meetings.flatMap((m) => m.formats))].sort();
  const profileLabelled = codes.filter((c) => profiles.some((p) => p.formats[c]));
  const unlabelled = codes.filter(
    (c) => !profiles.some((p) => p.formats[c]) && fallbackLabel(c) === c,
  );
  console.log(`     ${codes.length} codes seen; ${profileLabelled.length} labelled by the server itself`);
  console.log(`     no label anywhere: ${unlabelled.join(' ') || 'none'}`);
  check('server format tables label nearly everything',
    profileLabelled.length >= codes.length * 0.8,
    `${profileLabelled.length}/${codes.length}`);

  console.log('\n11. every offered filter is honoured by at least one region');
  const orphans = FORMAT_FILTERS.filter((f) => !profiles.some((p) => p.byWorldId[f.worldId]?.length));
  console.log(`     unsupported everywhere: ${orphans.map((f) => f.label).join(', ') || 'none'}`);
  check('no filter is offered that no server can honour', orphans.length === 0,
    orphans.map((f) => `${f.label}(${f.worldId})`).join(' '));

  console.log(`\n${failures === 0 ? 'PASS' : `FAIL — ${failures} check(s)`}\n`);
  if (failures) process.exitCode = 1;
}

void main();
