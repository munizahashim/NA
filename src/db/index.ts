import * as SQLite from 'expo-sqlite';

/**
 * Local database.
 *
 * Everything the user writes — clean date, journal, check-ins, step work,
 * support contacts — lives here on the device and is never uploaded. There is no
 * account and no server of ours to sync to. The meeting cache is the only table
 * holding data that came from the network, and it exists so search keeps working
 * with no signal.
 *
 * See `docs/PRIVACY.md` for what that does and does not protect against.
 */

const DB_NAME = 'anchor.db';

let handle: SQLite.SQLiteDatabase | null = null;

/**
 * Schema is applied with `user_version` migrations. Add a new numbered block
 * rather than editing an old one — an installed app has already run the old one.
 */
const MIGRATIONS: Array<(db: SQLite.SQLiteDatabase) => Promise<void>> = [
  // 1 — initial schema
  async (db) => {
    await db.execAsync(`
      CREATE TABLE settings (
        key   TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );

      -- One row per day the user checked in. \`day\` is a civil YYYY-MM-DD in the
      -- user's own calendar, never a timestamp: see src/lib/civilDate.ts.
      CREATE TABLE check_ins (
        day        TEXT PRIMARY KEY NOT NULL,
        mood       INTEGER,
        craving    INTEGER,
        gratitude  TEXT,
        note       TEXT,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE journal_entries (
        id         TEXT PRIMARY KEY NOT NULL,
        day        TEXT NOT NULL,
        title      TEXT,
        body       TEXT NOT NULL,
        -- Free-form comma-separated tags. Kept denormalised: a join table for a
        -- few thousand personal entries buys nothing.
        tags       TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX idx_journal_day ON journal_entries (day DESC);

      -- One row per prompt the user has answered, per step.
      CREATE TABLE step_answers (
        step       INTEGER NOT NULL,
        prompt_id  TEXT NOT NULL,
        answer     TEXT NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (step, prompt_id)
      );

      CREATE TABLE support_contacts (
        id         TEXT PRIMARY KEY NOT NULL,
        name       TEXT NOT NULL,
        phone      TEXT NOT NULL,
        -- 'sponsor' contacts sort first and get the big button on the crisis screen.
        role       TEXT NOT NULL DEFAULT 'friend',
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      -- Cached BMLT server profiles, so routing and format translation work
      -- offline and we do not re-profile 40 servers on every launch.
      CREATE TABLE server_profiles (
        url        TEXT PRIMARY KEY NOT NULL,
        id         TEXT NOT NULL,
        name       TEXT NOT NULL,
        bbox       TEXT,
        formats    TEXT NOT NULL,
        fetched_at INTEGER NOT NULL
      );

      -- Cached meetings. \`key\` is "<rootServerUri>#<bmltId>".
      CREATE TABLE cached_meetings (
        key        TEXT PRIMARY KEY NOT NULL,
        payload    TEXT NOT NULL,
        latitude   REAL,
        longitude  REAL,
        weekday    INTEGER NOT NULL,
        cached_at  INTEGER NOT NULL
      );
      CREATE INDEX idx_cached_weekday ON cached_meetings (weekday);

      CREATE TABLE favourite_meetings (
        key        TEXT PRIMARY KEY NOT NULL,
        payload    TEXT NOT NULL,
        added_at   INTEGER NOT NULL
      );

      -- Meetings the user actually attended, for the Today screen and streaks.
      CREATE TABLE attendance (
        id          TEXT PRIMARY KEY NOT NULL,
        day         TEXT NOT NULL,
        meeting_key TEXT,
        meeting_name TEXT NOT NULL,
        created_at  INTEGER NOT NULL
      );
      CREATE INDEX idx_attendance_day ON attendance (day DESC);
    `);
  },
];

/**
 * Opens the database and brings the schema up to date. Safe to call repeatedly;
 * the handle is memoised.
 */
export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (handle) return handle;

  const db = await SQLite.openDatabaseAsync(DB_NAME);
  // WAL keeps a write from blocking the reads the UI is doing.
  await db.execAsync('PRAGMA journal_mode = WAL;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  for (let v = current; v < MIGRATIONS.length; v += 1) {
    await MIGRATIONS[v](db);
    // PRAGMA does not accept bound parameters, and v is a loop integer.
    await db.execAsync(`PRAGMA user_version = ${v + 1};`);
  }

  handle = db;
  return db;
}

/** Wipes every user-authored table. Used by "delete my data" in Settings. */
export async function eraseAllUserData(): Promise<void> {
  const db = await getDb();
  await db.withExclusiveTransactionAsync(async (txn) => {
    for (const table of [
      'settings',
      'check_ins',
      'journal_entries',
      'step_answers',
      'support_contacts',
      'favourite_meetings',
      'attendance',
      'cached_meetings',
    ]) {
      await txn.execAsync(`DELETE FROM ${table};`);
    }
  });
}

export function newId(): string {
  // Good enough for local row ids: no coordination, no collisions in practice.
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}
