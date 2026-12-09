# Anchor — working notes

A companion app for people in 12-step recovery. Expo / React Native, iOS + Android.
See `README.md` for what it does and `docs/PRIVACY.md` for the privacy contract.

This file is the short list of things that are **not** obvious from reading the
code, and that have already been got wrong once.

## Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before
writing any code. Do not rely on memory of older Expo APIs.

Note: the App Store build of Expo Go is pinned to SDK 54 pending Apple review, so
**this project cannot run in Expo Go on a physical iPhone.** Use the iOS Simulator,
an Android device, `eas go`, or the browser build. Do not "fix" this by guessing.

---

## Hard rules

### 1. Never ship as "NA" / "Narcotics Anonymous", never use the NA service symbol

Trademarks of Narcotics Anonymous World Services, Inc. Shipping under their name or
mark gets rejected by App Review as impersonation. The app name lives in exactly one
place, `src/constants/app.ts`, plus `name` in `app.json`.

### 2. Never bundle fellowship literature

The Twelve Steps text, the Basic Text, *Just for Today* and *A Spiritual Principle a
Day* are all copyrighted. `src/lib/content/reflections.ts` and
`src/lib/content/steps.ts` contain **original writing only**, and both say so in a
header comment. Keep it that way. Step screens tell the user to read the step from
their own book — that is deliberate, not a gap to fill.

### 3. Never claim the journal is encrypted

It is not. The journal lock is device biometrics in front of plain SQLite.
`docs/PRIVACY.md` and the Settings copy state this plainly. If you add real
encryption, update both — and note the forgotten-passphrase trade-off honestly.

### 4. Re-verify every helpline before release

`src/lib/content/helplines.ts` — checked August 2026 against each operator's own
site, with sources recorded per entry. Numbers change. Never add one you have not
verified. Never remove `FIND_A_HELPLINE_URL`; it is the fallback for unlisted
countries.

---

## Landmines

Each of these failed *silently* — no crash, no error, just wrong output.

### Clean time: never subtract timestamps

`(Date.now() - start) / 86_400_000` is the bug behind the official NA app's "off by
1–2 days" reviews. It drifts across DST and depends on time-of-day and UTC offset.

A clean date is a **calendar day with no time and no zone**. `src/lib/civilDate.ts`
works in `{y, m, d}` and converts via `Date.UTC` (pure Gregorian, no DST). Day 1 is
the clean date itself. `npm run verify:cleantime` proves it in 6 timezones and prints
where the naive method drifts — it drifts by a day in Auckland and Chatham.

Do not introduce `new Date(isoString)` for clean dates. It parses as midnight UTC and
reintroduces the off-by-one.

### BMLT `formats[]` takes numeric server-local IDs, not format codes

`formats[]=NEW` is **silently ignored** and returns the unfiltered set (236 meetings).
`formats[]=285` returns the correct 6. Codes *and* IDs vary by region: "newcomer" is
`NEW` in the south-east but `B` in New York and Ohio; "children welcome" is id 7 on
one server and 44 on another.

The only stable identity is `world_id`. Filters are expressed in world IDs, translated
per server via each server's own format table, then **re-checked client-side**. If a
region does not publish a requested format at all, that server is skipped and reported
in `unsupportedFilters` — never returned unfiltered. A silently-dropped filter is
worse than no filter, because the user believes the list.

### BMLT routing uses `GetCoverageArea`, not `GetServerInfo`

`centerLatitude` is operator-configured and several servers never change it — Aotearoa
New Zealand, New England, Wisconsin and Western States all report the same default
point in Los Angeles. `GetCoverageArea` is derived from real meeting data.

### Do not use `withExclusiveTransactionAsync` for bulk writes

It deadlocked: profiles are saved in batches while a search reads `cached_meetings`,
and the exclusive lock blocked that read — profiling stopped after the first 6 servers
and the screen sat on "Searching meeting directories…" forever. These are idempotent
upserts; a plain `withTransactionAsync` is correct. See `src/db/meetings.ts`.

### Settings must go through the store, not the db helper

Writing straight to the `settings` table leaves `AppProvider` state stale, so every
screen keeps showing the old value until relaunch. This shipped once as "no clean date
set" immediately after onboarding saved one.

Use `useApp().update(key, value)`. There is deliberately no `setCleanDate()` helper —
it was removed because its existence invited the bug.

### Do not put `profiles` in a search effect's deps

Profiling publishes ~7 incremental batches. Depending on `profiles` recreated
`searchAt` each time, which re-fired the effect and **aborted the in-flight search** —
so it never completed. `useMeetingSearch` exposes `searchToken` for this: it changes
twice (first servers available, profiling finished), not once per batch.

### Never report "no meetings found" while the directory is still loading

Profiling ~40 servers takes over a minute on a first launch. Searching an empty
profile set finds nothing, and reporting that as an answer is a false negative that
sat on screen for minutes. `useMeetingSearch` exposes `profiling` for this; the screen
shows a loading state instead.

---

## Verifying

```sh
npm run verify        # typecheck + clean-time across 6 TZs + live BMLT checks
npm run verify:bundle # iOS bundle builds through Metro

EXPO_PUBLIC_BMLT_PROXY=/__bmlt npm run build:web
npm run serve:web     # SPA-fallback server + dev CORS proxy on :8099
npm run smoke         # headless Chromium, 17 screens, asserts content
```

`npm run smoke` asserts per-screen copy, so a blank screen or failed navigation fails
the run rather than passing as "no errors". It ignores CORS errors, which exist only
in browsers. Use `domcontentloaded`, never `networkidle` — with the dev proxy on, the
app profiles directories in the background and the network never goes idle.

The dev proxy (`scripts/serve-web.mjs`) is gated behind `EXPO_PUBLIC_BMLT_PROXY`,
unset in real builds. Its allowlist is **derived from the bundled root-server list** —
an earlier version used guessed regexes and silently 403'd `todayna.org` and
`nerna.org`, which looked exactly like "no meetings in your area".

Web is not a shipping target. It exists so the render tree can be exercised without
Xcode. GPS, Face ID, telephony, maps hand-off and haptics still need a real device —
**none of them have been tested on hardware yet.**

## Conventions

- Never hardcode colour: use `useTheme().c` and the tokens in `src/theme/theme.ts`.
  Both light and dark are defined; new colours go in both.
- Never hardcode spacing: `space(n)` on a 4pt scale.
- Text goes through `<Txt variant=… color=…>`, not bare `<Text>`.
- `src/lib/bmlt/rootServers.ts` is generated — edit `scripts/gen-root-servers.ts`
  then run `npm run gen:rootservers`.
- Comments explain *why*, especially where the obvious approach is wrong. The comments
  flagging these landmines are load-bearing — do not tidy them away.
