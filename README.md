# Anchor

A companion app for people in 12-step recovery. Expo / React Native, iOS and Android
from one codebase.

Built as an independent alternative to the official **NA Meeting Search** app
(3.1★, 170 ratings), targeting the four things its reviews complain about most:
clean-time miscounts, broken location detection, stale meeting data, and a
redesign that made finding a meeting harder.

---

## Read this first: name, logo, and literature

**This app must not ship as "NA" or "Narcotics Anonymous", and must not use the NA
service symbol.** Those are trademarks of Narcotics Anonymous World Services, Inc.
(na.org footer: *"Copyright 2026 NA World Services, Inc. All rights reserved."*).
Shipping under their name or mark would be rejected by App Review as
impersonation, quite apart from the legal exposure.

The app name lives in exactly one place — [`src/constants/app.ts`](src/constants/app.ts) —
plus `name` in `app.json`. "Anchor" is a working title; change both and you are done.

**No fellowship literature is bundled.** The Twelve Steps text, the Basic Text,
*Just for Today* and *A Spiritual Principle a Day* are all copyrighted. Instead:

- Daily reflections are **original writing** — [`src/lib/content/reflections.ts`](src/lib/content/reflections.ts)
- Step work provides **original questions** and tells the user to read the step
  from their own book — [`src/lib/content/steps.ts`](src/lib/content/steps.ts)

Both files carry a comment saying so. Please keep it that way.

---

## What it does

| Area | What is in it |
| --- | --- |
| **Today** | Clean-time count, milestone celebration, two-tap daily check-in, an original daily reflection, today's saved meetings, streak/attendance stats |
| **Meetings** | Location or text search across ~40 real regional directories, day/venue/format filters, offline cache, saved meetings, directions and one-tap join for online meetings |
| **Journal** | Private entries with autosave, tags, search, mood trend, optional Face ID lock, twelve-step worksheets |
| **Support** | "I want to use" urge-surfing timer, one-tap sponsor call, 5-4-3-2-1 grounding, verified national helplines, emergency number |

There is no account, no analytics, and no server of ours. See [`docs/PRIVACY.md`](docs/PRIVACY.md).

---

## Two things worth knowing about the implementation

### 1. Clean time never subtracts timestamps

The common bug — and the one behind the official app's "off by 1–2 days" reviews — is:

```js
Math.floor((Date.now() - start) / 86_400_000)   // wrong
```

That drifts across DST (a local day can be 23 or 25 hours) and depends on the
time of day and the user's UTC offset. A clean date is a **calendar day with no
time and no zone**, so [`src/lib/civilDate.ts`](src/lib/civilDate.ts) works in
`{y, m, d}` and converts to an integer day number via `Date.UTC`, which is pure
Gregorian arithmetic with no DST in it. Day 1 is the clean date itself.

`npm run verify:cleantime` runs 31 assertions in six timezones — including
southern-hemisphere DST and the 45-minute Chatham offset — and prints where the
naive method drifts. It does drift, by a day, in Auckland and Chatham.

### 2. Meeting search routes across real regional servers

NA World Services states plainly that it *"does not keep a database of in-person
NA meetings"*, which is why the official app can only link out to regional
websites. The data actually lives on ~40 independent **BMLT** root servers.

Two API facts, both learned by probing live servers, both of which fail *silently*
if you get them wrong (see the header comment in [`src/lib/bmlt/client.ts`](src/lib/bmlt/client.ts)):

- **Route with `GetCoverageArea`, not `GetServerInfo`.** `centerLatitude` is
  operator-configured and several servers never change it — Aotearoa New Zealand,
  New England, Wisconsin and Western States all report the same default point in
  Los Angeles. `GetCoverageArea` is derived from real meeting data.
- **`formats[]` takes numeric, server-local IDs, not format codes.**
  `formats[]=NEW` is *ignored* and returns the unfiltered set (236 meetings);
  `formats[]=285` correctly returns 6. Worse, codes and IDs both vary by region:
  "newcomer" is `NEW` in the south-east but `B` in New York and Ohio, and
  "children welcome" is id 7 on one server and 44 on another. The stable identity
  is `world_id`, so filters are expressed in world IDs and translated per server,
  then re-checked client-side.

`npm run verify:bmlt` asserts all of this against live servers.

---

## Running it

### In a browser (works today, no Xcode, no device)

```sh
npm install
npm run build:web    # EXPO_PUBLIC_BMLT_PROXY=/__bmlt is set for you below
npm run serve:web    # http://localhost:8099
```

To get real meeting data in the browser, build with the dev proxy enabled:

```sh
EXPO_PUBLIC_BMLT_PROXY=/__bmlt npm run build:web
npm run serve:web
```

BMLT servers send no `Access-Control-Allow-Origin`, so a browser blocks them.
`scripts/serve-web.mjs` forwards those requests server-side and adds the header;
its allowlist is derived from the bundled root-server list, so it is not an open
relay. Native builds never use it — `EXPO_PUBLIC_BMLT_PROXY` is unset in any real
build and `viaProxy()` becomes a no-op.

Everything works in the browser except GPS (the browser prompts instead), Face ID,
and tap-to-call.

### On a device

```sh
npm start            # then press i / a, or scan the QR
```

**Expo Go will not work for this project on a physical iPhone.** The App Store
build of Expo Go is stuck at SDK 54 — Apple has not approved Expo's SDK 55/56/57
submissions — and this project is SDK 57, so it is rejected with "Project is
incompatible with this version of Expo Go". Options:

- **iOS Simulator** (needs Xcode): Expo Go for SDK 57 works there — `npm run ios`.
- **Android**: Expo Go for SDK 57 works on real Android devices today.
- **`eas go`**: builds your own Expo Go to TestFlight; needs an Apple Developer account.
- **Downgrade to SDK 54** if running on a physical iPhone via Expo Go matters more
  than staying current.

There is no bundled map view: directions hand off to Apple/Google Maps, which is
what people want anyway and avoids a native dependency that is not in Expo Go.

## Verifying it

```sh
npm run verify          # typecheck + clean-time (6 timezones) + live BMLT checks
npm run verify:bundle   # confirm the iOS bundle builds through Metro

npm run build:web       # web build, used only for the smoke test
npm run serve:web       # SPA-fallback server on :8099
npm run smoke           # boot in headless Chromium, walk all 17 screens
```

`npm run smoke` is a runtime check, not a shipping target — web exists here purely
because it exercises the real render tree without Xcode. It asserts screen content,
so a blank screen or failed navigation fails the run. It ignores CORS errors, which
only exist in a browser; `verify:bmlt` covers those endpoints properly.

**Not yet verified on a device.** There is no Xcode on the machine this was built
on, so the following are written but unexercised on real hardware: Face ID
(`expo-local-authentication`), telephony (`tel:` / `sms:`), GPS
(`expo-location`), maps hand-off, and haptics.

## Layout

```
app/                      expo-router routes
  (tabs)/                 Today · Meetings · Journal · Support
  meeting/[key].tsx       meeting detail
  stepwork/[step].tsx     one step's worksheet
  urge.tsx grounding.tsx  crisis tools (full-screen modals)
src/
  lib/civilDate.ts        calendar arithmetic — the clean-time fix lives here
  lib/cleanTime.ts        day count, breakdown, streaks
  lib/milestones.ts       milestone ladder and keytag colours
  lib/bmlt/               meeting API: routing, world-id filters, normalisation
  lib/content/            original reflections, step prompts, verified helplines
  db/                     SQLite schema and typed queries
  ui/                     design system
  theme/                  tokens (light and dark)
scripts/                  verification harnesses and the smoke test
```

## Before submitting to the App Store

1. Rename off "Anchor" if you want something else — one constant plus `app.json`.
2. Replace `com.example.anchorrecovery` with a real bundle ID, and the placeholder
   icons in `assets/`.
3. Re-verify every helpline number in [`src/lib/content/helplines.ts`](src/lib/content/helplines.ts).
   They were checked in August 2026 against the operators' own sites; numbers change.
4. Run the device checks listed above.
5. Age rating: the official app uses 17+/18+. Expect App Review to ask about the
   health claims and the crisis features — the disclaimers in onboarding and
   Settings are there for that conversation.
