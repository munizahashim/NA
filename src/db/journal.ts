import { getDb, newId } from './index';
import { toISO, todayCivil } from '../lib/civilDate';

/**
 * Journal, daily check-ins and step work.
 *
 * All three are keyed by civil day (`YYYY-MM-DD`) rather than a timestamp, so an
 * entry written at 1am belongs to the day the user thinks it does, and a check-in
 * streak cannot be broken by crossing a timezone.
 */

// ------------------------------------------------------------------- check-ins

export type CheckIn = {
  day: string;
  /** 1 (rough) .. 5 (good). */
  mood: number | null;
  /** 0 (no craving) .. 4 (severe). Kept separate from mood on purpose. */
  craving: number | null;
  gratitude: string | null;
  note: string | null;
};

export async function upsertCheckIn(input: Omit<CheckIn, 'day'> & { day?: string }): Promise<void> {
  const db = await getDb();
  const day = input.day ?? toISO(todayCivil());
  await db.runAsync(
    `INSERT INTO check_ins (day, mood, craving, gratitude, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(day) DO UPDATE SET
       mood = excluded.mood, craving = excluded.craving,
       gratitude = excluded.gratitude, note = excluded.note`,
    day,
    input.mood,
    input.craving,
    input.gratitude,
    input.note,
    Date.now(),
  );
}

export async function getCheckIn(day: string): Promise<CheckIn | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<CheckIn>(
    'SELECT day, mood, craving, gratitude, note FROM check_ins WHERE day = ?',
    day,
  );
  return row ?? null;
}

/** Every day the user has checked in, newest first. Feeds `checkInStreak`. */
export async function checkInDays(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ day: string }>('SELECT day FROM check_ins ORDER BY day DESC');
  return rows.map((r) => r.day);
}

/** Recent check-ins for the mood/craving trend on the progress view. */
export async function recentCheckIns(limit = 30): Promise<CheckIn[]> {
  const db = await getDb();
  return db.getAllAsync<CheckIn>(
    'SELECT day, mood, craving, gratitude, note FROM check_ins ORDER BY day DESC LIMIT ?',
    limit,
  );
}

// --------------------------------------------------------------------- journal

export type JournalEntry = {
  id: string;
  day: string;
  title: string | null;
  body: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
};

type JournalRow = {
  id: string;
  day: string;
  title: string | null;
  body: string;
  tags: string;
  created_at: number;
  updated_at: number;
};

function rowToEntry(row: JournalRow): JournalEntry {
  return {
    id: row.id,
    day: row.day,
    title: row.title,
    body: row.body,
    tags: row.tags ? row.tags.split(',').filter(Boolean) : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createJournalEntry(input: {
  title?: string | null;
  body: string;
  tags?: string[];
  day?: string;
}): Promise<string> {
  const db = await getDb();
  const id = newId();
  const now = Date.now();
  await db.runAsync(
    `INSERT INTO journal_entries (id, day, title, body, tags, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    id,
    input.day ?? toISO(todayCivil()),
    input.title?.trim() || null,
    input.body,
    (input.tags ?? []).join(','),
    now,
    now,
  );
  return id;
}

export async function updateJournalEntry(
  id: string,
  input: { title?: string | null; body: string; tags?: string[] },
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE journal_entries SET title = ?, body = ?, tags = ?, updated_at = ? WHERE id = ?',
    input.title?.trim() || null,
    input.body,
    (input.tags ?? []).join(','),
    Date.now(),
    id,
  );
}

export async function deleteJournalEntry(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM journal_entries WHERE id = ?', id);
}

export async function getJournalEntry(id: string): Promise<JournalEntry | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<JournalRow>('SELECT * FROM journal_entries WHERE id = ?', id);
  return row ? rowToEntry(row) : null;
}

export async function listJournalEntries(search?: string): Promise<JournalEntry[]> {
  const db = await getDb();
  if (search?.trim()) {
    const like = `%${search.trim()}%`;
    const rows = await db.getAllAsync<JournalRow>(
      `SELECT * FROM journal_entries
       WHERE body LIKE ? OR title LIKE ? OR tags LIKE ?
       ORDER BY day DESC, created_at DESC`,
      like,
      like,
      like,
    );
    return rows.map(rowToEntry);
  }
  const rows = await db.getAllAsync<JournalRow>(
    'SELECT * FROM journal_entries ORDER BY day DESC, created_at DESC',
  );
  return rows.map(rowToEntry);
}

export async function journalCount(): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM journal_entries');
  return row?.n ?? 0;
}

// ------------------------------------------------------------------- step work

export type StepAnswer = { step: number; promptId: string; answer: string; updatedAt: number };

export async function saveStepAnswer(
  step: number,
  promptId: string,
  answer: string,
): Promise<void> {
  const db = await getDb();
  const trimmed = answer.trim();
  if (!trimmed) {
    await db.runAsync('DELETE FROM step_answers WHERE step = ? AND prompt_id = ?', step, promptId);
    return;
  }
  await db.runAsync(
    `INSERT INTO step_answers (step, prompt_id, answer, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(step, prompt_id) DO UPDATE SET answer = excluded.answer, updated_at = excluded.updated_at`,
    step,
    promptId,
    trimmed,
    Date.now(),
  );
}

export async function getStepAnswers(step: number): Promise<Record<string, string>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ prompt_id: string; answer: string }>(
    'SELECT prompt_id, answer FROM step_answers WHERE step = ?',
    step,
  );
  return Object.fromEntries(rows.map((r) => [r.prompt_id, r.answer]));
}

/** How many prompts have been answered per step, for the progress list. */
export async function stepProgress(): Promise<Record<number, number>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ step: number; n: number }>(
    'SELECT step, COUNT(*) AS n FROM step_answers GROUP BY step',
  );
  return Object.fromEntries(rows.map((r) => [r.step, r.n]));
}

// ------------------------------------------------------------ support contacts

export type SupportContact = {
  id: string;
  name: string;
  phone: string;
  role: 'sponsor' | 'friend' | 'professional';
  sortOrder: number;
};

export async function listSupportContacts(): Promise<SupportContact[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: string;
    name: string;
    phone: string;
    role: string;
    sort_order: number;
  }>(
    // Sponsor first, then the user's own ordering. The crisis screen relies on
    // this order and must never show a random contact in the primary slot.
    `SELECT id, name, phone, role, sort_order FROM support_contacts
     ORDER BY CASE role WHEN 'sponsor' THEN 0 WHEN 'friend' THEN 1 ELSE 2 END, sort_order, name`,
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    phone: r.phone,
    role: (r.role === 'sponsor' || r.role === 'professional' ? r.role : 'friend') as
      | 'sponsor'
      | 'friend'
      | 'professional',
    sortOrder: r.sort_order,
  }));
}

export async function upsertSupportContact(contact: {
  id?: string;
  name: string;
  phone: string;
  role: SupportContact['role'];
}): Promise<void> {
  const db = await getDb();
  const id = contact.id ?? newId();
  await db.runAsync(
    `INSERT INTO support_contacts (id, name, phone, role, sort_order) VALUES (?, ?, ?, ?, 0)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, phone = excluded.phone, role = excluded.role`,
    id,
    contact.name.trim(),
    contact.phone.trim(),
    contact.role,
  );
}

export async function deleteSupportContact(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM support_contacts WHERE id = ?', id);
}
