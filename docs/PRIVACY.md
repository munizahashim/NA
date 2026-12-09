# Privacy: what is true, and what is not

This app is used by people whose recovery could be damaged by disclosure. That
makes vague privacy claims worse than none, so this file states exactly what the
code does — and is deliberately explicit about what the protections do *not* cover.

If you change the code, change this file to match.

## There is no account and no server of ours

No sign-up, no email, no user ID, no analytics, no crash reporting, no ad SDK.
Nothing is uploaded, so there is nothing of yours on anyone's server to leak,
subpoena, or sell. The app is fully functional with the network switched off,
apart from searching for new meetings.

## What is stored, and where

Everything lives in one SQLite database on the device
(`anchor.db`, schema in [`src/db/index.ts`](../src/db/index.ts)):

| Data | Table |
| --- | --- |
| Clean date, units, preferences, last known coordinates | `settings` |
| Daily check-ins (mood, craving, note) | `check_ins` |
| Journal entries | `journal_entries` |
| Twelve-step answers | `step_answers` |
| Sponsor and support contacts | `support_contacts` |
| Saved meetings | `favourite_meetings` |
| Meetings you logged attending | `attendance` |
| Cached meetings and server profiles | `cached_meetings`, `server_profiles` |

**Settings → Delete everything** truncates all of the above. It is immediate and
irreversible.

## What leaves the device

Exactly three things, all of them to public meeting directories:

1. **Your coordinates**, when you search for nearby meetings. Sent to the BMLT
   root servers covering your region so they can return meetings near you. There
   is no identifier attached — the request is indistinguishable from anyone else's.
2. **Your search text**, when you search by town or meeting name.
3. **A request for the public root-server directory**, to learn which regional
   servers exist.

Those servers are run by local service bodies, not by us, and they have their own
logs and their own policies. Your IP address is visible to them, as it is to any
website you visit.

Nothing else. Your journal, step work, check-ins, clean date and contacts are
never transmitted anywhere.

Two user-initiated exceptions, both requiring an explicit confirmation each time:

- **Copy for your sponsor** puts a journal entry on the system clipboard. Once it
  is there, any app that reads the clipboard can see it.
- **Calling** a contact or helpline hands the number to the phone app, which
  creates a record in your call history and your carrier's.

## The journal lock: what it does and does not do

Settings → **Lock the journal** requires Face ID, Touch ID or your device passcode
before the Journal tab will open.

**What it stops:** someone picking up your unlocked phone and reading your journal.
That is the realistic threat for most people, and it handles it.

**What it does not stop — this matters:**

- **It is not encryption.** The text sits in plain SQLite. The only encryption is
  your device's own full-disk encryption, which is unlocked whenever the phone is.
- Anyone who knows your passcode can read everything.
- Anyone with access to an unencrypted device backup can read the database file.
- Forensic tools with device access can read it.
- Someone enrolled in Face ID on your phone can pass the lock.

We do not implement app-level encryption, and saying so is more useful than
implying otherwise. Real at-rest encryption needs a key derived from a passphrase
the app never stores — which means if you forget it, your step work is gone
forever. That is a serious trade-off, not an obvious win, and it is not currently
made.

**If disclosure would put you in danger, keep the most sensitive material on paper.**

## Permissions

| Permission | Why | If you refuse |
| --- | --- | --- |
| Location (when in use) | Sort meetings by distance from you | Search by town name instead; everything else works |
| Face ID / biometrics | Unlock the journal, if you turn that on | The lock is unavailable; the journal opens normally |

Location is requested only when you use meeting search, never in the background.
The last fix is cached in `settings` so search works before a new fix arrives; it
is removed by **Delete everything**.

If your device has no biometrics or passcode enrolled, the journal lock is bypassed
rather than locking you out of your own writing with no way back in — see the
comment in [`app/(tabs)/journal.tsx`](<../app/(tabs)/journal.tsx>).

## Anonymity

The app never asks for your name. Support contacts are labelled however you type
them — first names are fine and are what the placeholder suggests. Nothing about
you is sent to a meeting directory beyond a coordinate pair.

## What this app is not

It is not medical care, not treatment, and not a crisis service. It is not
affiliated with, endorsed by, or produced by Narcotics Anonymous World Services,
Alcoholics Anonymous, or any other fellowship. The helpline numbers in
[`src/lib/content/helplines.ts`](../src/lib/content/helplines.ts) connect you to
organisations that *are* crisis services; use them.
