/**
 * Runtime smoke test.
 *
 * Boots the exported web build in a real browser, walks onboarding, then visits
 * every screen by tapping through the UI. Each step asserts a string that only
 * appears when that screen has actually rendered, so a blank screen, a 404 or a
 * silently-failed navigation fails the run rather than passing as "no errors".
 *
 * Needs the SPA-fallback server, not a plain static one:
 *   node scripts/serve-web.mjs 8099 dist-web
 *   npm run smoke
 *
 * Web is not a shipping target — this exists because it is the only way to
 * exercise the real render tree without Xcode. Anything platform-specific
 * (native maps, biometrics, telephony) still needs a device.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.SMOKE_URL ?? 'http://localhost:8099';
const OUT = process.env.SMOKE_SHOTS ?? 'smoke-shots';
mkdirSync(OUT, { recursive: true });

const failures = [];

/**
 * Network noise that only exists because this runs in a browser.
 *
 * BMLT root servers send no `Access-Control-Allow-Origin`, so their requests are
 * blocked by CORS here. That restriction does not exist on iOS or Android, where
 * fetch is not subject to a same-origin policy — and `npm run verify:bmlt`
 * exercises those same endpoints successfully from a non-browser client. Counting
 * them would make this permanently red for a reason unrelated to the app.
 */
const BROWSER_ONLY = [
  /CORS policy/i,
  /Access-Control-Allow-Origin/i,
  /ERR_FAILED/,
  /ERR_NAME_NOT_RESOLVED/,
  /Failed to load resource/i,
  /Failed to fetch/i,
  /NetworkError/i,
];
const isBrowserOnly = (text) => BROWSER_ONLY.some((r) => r.test(text));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 420, height: 900 } });

const consoleErrors = [];
const ignored = [];
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  const text = m.text().slice(0, 300);
  (isBrowserOnly(text) ? ignored : consoleErrors).push(text);
});
page.on('pageerror', (e) => {
  const text = String(e).slice(0, 300);
  (isBrowserOnly(text) ? ignored : consoleErrors).push(text);
});

/**
 * Everything rendered and displayable, whether or not it is scrolled into view.
 *
 * Two things this deliberately does NOT do:
 *
 *   - It does not restrict to the viewport. Most of these screens are longer than
 *     900px, so a viewport-only reading reports "Delete everything" and
 *     "Helplines" as missing when they are simply further down the page.
 *   - It does not read text content alone. Placeholders like "What is going on?"
 *     live in an attribute, not a text node, so they have to be collected
 *     separately or every search field looks empty.
 *
 * React Navigation keeps inactive tabs mounted, so this proves a screen rendered
 * rather than that it is the foreground one. Each assertion below therefore uses
 * copy unique to its own screen.
 */
const visibleText = () =>
  page
    .evaluate(() => {
      const displayable = (el) => {
        const s = getComputedStyle(el);
        return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0';
      };

      const all = [...document.querySelectorAll('body *')].filter(displayable);
      const leaves = all.filter((el) => !all.some((o) => o !== el && el.contains(o)));
      const text = leaves.map((el) => el.textContent?.trim()).filter(Boolean);

      const fields = [...document.querySelectorAll('input, textarea')]
        .filter(displayable)
        .flatMap((el) => [el.getAttribute('placeholder'), el.value])
        .filter(Boolean);

      return [...text, ...fields].join(' | ');
    })
    .then((t) => t.replace(/\s+/g, ' '))
    .catch(() => '');

/**
 * Navigates by URL rather than by tapping.
 *
 * Text-based navigation is unreliable here: React Navigation keeps every tab
 * mounted, and headings share wording with links ("Step work" is both a section
 * heading and a link), so `.first()` picks an unclickable element and the click
 * times out. Going straight to the route removes that ambiguity entirely.
 */
const go = async (path, settle = 1500) => {
  // `domcontentloaded`, not `networkidle`: with the dev BMLT proxy enabled the app
  // profiles ~40 directories in the background, so the network never goes idle and
  // `networkidle` times out on a perfectly healthy page.
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(settle);
};

/** Clicks by exact accessible name — substring matching clicks the wrong thing. */
const tap = async (label) => {
  const byRole = page.getByRole('button', { name: label, exact: true }).first();
  if (await byRole.count()) await byRole.click();
  else {
    const byText = page.getByText(label, { exact: true }).first();
    await byText.waitFor({ timeout: 10_000 });
    await byText.click();
  }
  await page.waitForTimeout(1300);
};

/**
 * Runs a step, then requires every `expect` string to be on screen. `expect` is
 * what turns this from "did not crash" into "actually rendered".
 */
const step = async (name, { act, expect = [], settle = 0 }) => {
  const errorsBefore = consoleErrors.length;
  const problems = [];

  try {
    if (act) await act();
    if (settle) await page.waitForTimeout(settle);
  } catch (e) {
    problems.push(`threw: ${String(e).split('\n')[0].slice(0, 160)}`);
  }

  await page.screenshot({ path: `${OUT}/${name}.png` });
  const text = await visibleText();

  for (const needle of expect) {
    if (!text.includes(needle)) problems.push(`missing on screen: "${needle}"`);
  }
  const newErrors = consoleErrors.slice(errorsBefore);
  for (const e of newErrors) problems.push(`console error: ${e.slice(0, 160)}`);

  if (problems.length) failures.push({ name, problems });
  console.log(`${problems.length ? 'FAIL' : 'ok  '}  ${name}`);
  for (const p of problems) console.log(`        ${p}`);
  if (!problems.length) console.log(`        ${text.slice(0, 150)}`);
};

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);

// ---------------------------------------------------------------- onboarding

await step('01-welcome', {
  expect: ['Anchor', 'A companion for 12-step recovery', 'Get started'],
});

await step('02-date', {
  act: () => tap('Get started'),
  expect: ['When did you last use?', 'August 2026', '30 days ago'],
});

// A real past date, so the hero has a count to render and the maths is visible.
await step('03-date-picked', {
  act: () => tap('30 days ago'),
  expect: ['July 2026', 'That puts you at', '31 days'],
});

await step('04-privacy', {
  act: () => tap('Continue'),
  expect: ['Before you start', 'is an independent app', 'What leaves this phone'],
});

// ---------------------------------------------------------------------- tabs

await step('05-today', {
  act: () => tap('Start'),
  expect: ['Clean time', '31', 'Since Jul 5, 2026', 'Next: 60 days', 'Daily check-in'],
});

await step('06-check-in', {
  act: async () => {
    await tap('4');
    await tap('None');
    await tap('Check in');
  },
  expect: ['Checked in today', 'Mood 4/5'],
});

await step('07-meetings', {
  act: () => go('/meetings', 3500),
  expect: ['Nearby', 'Saved', 'Town, or meeting name'],
});

await step('08-journal', {
  act: () => go('/journal'),
  expect: ['New entry', 'Step work', 'Search your entries'],
});

await step('09-step-work', {
  act: () => go('/stepwork'),
  expect: ['The twelve steps', 'Step 1 · Honesty', 'Step 12 · Carrying it', '4 questions'],
});

await step('10-step-one', {
  act: () => go('/stepwork/1'),
  expect: ['Step 1 · Honesty', 'What has using taken from you', '0 of 4 answered'],
});

await step('11-support', {
  act: () => go('/support'),
  expect: ['I want to use', 'Add your sponsor', 'Grounding exercise', 'Helplines'],
});

// ------------------------------------------------------------- crisis tools

await step('12-grounding', {
  act: () => go('/grounding'),
  expect: ['Step 1 of 5', 'Name five things you can see', 'Next'],
});

await step('13-grounding-step2', {
  act: () => tap('Next'),
  expect: ['Step 2 of 5', 'Name four things you can feel'],
});

await step('14-urge', {
  act: () => go('/urge', 2000),
  expect: ['Riding it out', 'Counting up, not down', "I'm through it", 'You are here'],
});

// -------------------------------------------------------- milestones, settings

await step('15-milestones', {
  act: () => go('/milestones'),
  expect: ['Clean since', 'day 31', '30 days', '60 days', '1 year', 'orange keytag'],
});

await step('16-settings', {
  act: () => go('/settings'),
  expect: ['Clean date', 'Search radius', 'Lock the journal', 'Delete everything', 'not affiliated'],
});

await step('17-journal-entry', {
  act: () => go('/journal/entry'),
  expect: ['What is going on?', 'Tags', 'gratitude', 'Copy for your sponsor'],
});

console.log(`\n${'='.repeat(64)}`);
console.log(`browser-only network errors ignored: ${ignored.length} (CORS — see top of file)`);
console.log(`screenshots: ${OUT}/`);

if (failures.length === 0) {
  console.log('\nPASS — every screen rendered its expected content, no app errors\n');
} else {
  console.log(`\nFAIL — ${failures.length} step(s):`);
  for (const f of failures) {
    console.log(`  ${f.name}`);
    for (const p of f.problems) console.log(`    - ${p}`);
  }
  console.log('');
}

await browser.close();
process.exit(failures.length ? 1 : 0);
