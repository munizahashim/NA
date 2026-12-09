import { dayOfYear, type Civil } from '../civilDate';

/**
 * Daily reflections.
 *
 * COPYRIGHT NOTE — READ BEFORE EDITING
 *
 * These are ORIGINAL, written for this app. Do not paste in Just for Today, A
 * Spiritual Principle a Day, the Basic Text, or any other fellowship literature:
 * all of it is copyrighted by the organisations that publish it, and bundling it
 * would be infringement regardless of attribution.
 *
 * Tone rules, so additions stay consistent:
 *   - No instructions from on high. Observations, not commands.
 *   - No promises about outcomes. Nobody can make those.
 *   - Spiritually neutral. A reader with no belief and a reader with a strong one
 *     should both find it usable.
 *   - Short. Someone reading this may have thirty seconds and a lot going on.
 */

export type Reflection = {
  id: number;
  title: string;
  body: string;
  /** One line to carry into the day. */
  closing: string;
};

export const REFLECTIONS: Reflection[] = [
  {
    id: 1,
    title: 'The smallest unit that works',
    body: 'A day is not a modest goal. It is the only span you can actually see the whole of, and the only one you have any real control over. A year of recovery is not a year-long decision — it is a day-long decision, made again, by someone who keeps turning out to be you.',
    closing: 'Today is enough to be responsible for.',
  },
  {
    id: 2,
    title: 'Cravings are weather',
    body: 'A craving arrives, builds, peaks and passes, whether or not you do anything about it. It feels like a command. It is closer to weather: real, sometimes severe, and not a message about who you are. You do not have to argue with it. You only have to still be here when it moves on.',
    closing: 'Wait it out. It has an ending built in.',
  },
  {
    id: 3,
    title: 'Ask before you need to',
    body: 'The hardest phone call is the one you make at your worst, to someone you have not spoken to in weeks. The easy version is a text on an ordinary Tuesday when nothing is wrong. Keeping the line warm is not weakness; it is what makes the line usable later.',
    closing: 'Message someone today while things are fine.',
  },
  {
    id: 4,
    title: 'Boring is a result',
    body: 'Early on, the quiet can feel like something has gone wrong. No crisis, no drama, nothing to manage. But a life with no emergencies in it is not empty — it is what people were describing when they said things get better. It takes a while to stop reading calm as danger.',
    closing: 'An uneventful day is a day that worked.',
  },
  {
    id: 5,
    title: 'The first thought is not the plan',
    body: 'Nobody gets to choose what occurs to them. You will have the thought. What you do in the thirty seconds afterwards is the part that belongs to you, and thirty seconds is usually long enough to do something else instead.',
    closing: 'The thought is not a decision.',
  },
  {
    id: 6,
    title: 'Tired, hungry, alone',
    body: 'A surprising share of what feels like a spiritual crisis at 11pm turns out to be low blood sugar and four hours of sleep. Check the physical things first. Not because feelings do not matter, but because they are much harder to read through exhaustion.',
    closing: 'Eat something. Sleep. Then decide how bad it is.',
  },
  {
    id: 7,
    title: 'You are allowed to be new',
    body: 'Everyone in the room was new once, and most of them remember it more clearly than they remember last week. Not knowing the language, the format, or where to sit is not a failure of preparation. It is the correct condition for a first meeting.',
    closing: 'Being new is a stage, not a verdict.',
  },
  {
    id: 8,
    title: 'Honesty is specific',
    body: '"I have been struggling" can be true and still hide everything. "I looked up my old dealer\'s number on Thursday" is the sentence that actually gets you help. Vagueness is comfortable, and it is usually the last thing protecting the problem.',
    closing: 'Say the specific thing to one person.',
  },
  {
    id: 9,
    title: 'The middle of the story',
    body: 'It is tempting to compare your worst week to someone else\'s best year, especially if they are the one talking. You are not seeing their whole record, and they are not seeing yours. Comparison is not a measurement — it is just a mood with numbers attached.',
    closing: 'Your only useful comparison is to yesterday.',
  },
  {
    id: 10,
    title: 'What the counter is for',
    body: 'The number is not a score, and it does not make you better than someone with less. What it is good for is evidence: proof, in a form your worst mood cannot argue with, that you have already done the difficult thing many times over.',
    closing: 'It is a record, not a rank.',
  },
  {
    id: 11,
    title: 'Resentment is expensive',
    body: 'Carrying it costs attention, sleep and patience — every day, at a rate you did not agree to. Letting go of one is not saying it was fine, or that they were right. It is declining to keep paying for something that already happened.',
    closing: 'Name the one that is costing you most.',
  },
  {
    id: 12,
    title: 'Show up unfinished',
    body: 'Waiting until you are doing well enough to go back is a trap with no exit. Meetings are not a reward for having had a good week. Turning up at your least presentable is the version that counts, and the room knows the difference.',
    closing: 'Go as you are. That is the point.',
  },
  {
    id: 13,
    title: 'Small repairs',
    body: 'You cannot fix five years in a weekend, and trying tends to end in giving up. But you can answer one message, pay back one loan, keep one arrangement. Trust is not restored by an announcement; it is restored by a boring pattern nobody has to be told about.',
    closing: 'Pick one small thing and finish it today.',
  },
  {
    id: 14,
    title: 'The people who stayed',
    body: 'Somebody kept the door open. Maybe they were clumsy about it, maybe they said the wrong thing, and maybe you were not able to walk through it at the time. It is worth noticing who is still there — and worth saying so, out loud, while you can.',
    closing: 'Tell one person you noticed.',
  },
  {
    id: 15,
    title: 'Halfway through a bad day',
    body: 'A day that started badly is not a write-off, and it does not have to be redeemed either. It can just continue. The idea that a ruined morning has to be finished off properly is one of the least examined thoughts most of us carry.',
    closing: 'You can start over at two in the afternoon.',
  },
  {
    id: 16,
    title: 'Say the number out loud',
    body: 'There is a particular kind of shame in a low day count, and it keeps people quiet in the exact room built for it. The number is information. Somebody in there has been where you are and will be glad you spoke.',
    closing: 'Nobody in that room is counting against you.',
  },
  {
    id: 17,
    title: 'Not every feeling needs handling',
    body: 'Some things want to be felt and then left alone. The instinct to fix, understand or resolve every uncomfortable state is often the same instinct that reached for something to change it. Sitting with it is a skill, and it does get easier.',
    closing: 'Let one feeling exist without doing anything about it.',
  },
  {
    id: 18,
    title: 'Routine is not a personality',
    body: 'Sleeping and eating at roughly the same times is not a loss of spontaneity, though it can feel that way at first. It is scaffolding. You are not building a rigid life; you are building one that can take some weight before anything gives.',
    closing: 'Protect the boring parts of your schedule.',
  },
  {
    id: 19,
    title: 'The story you tell about yourself',
    body: 'Most of us carry a summary, and it is usually harsher and older than the facts. Some of it was written by people who are no longer around, and it deserves re-reading rather than automatic belief.',
    closing: 'Ask whether the version in your head is current.',
  },
  {
    id: 20,
    title: 'Relapse is not the end of the story',
    body: 'If it happens, the dangerous part is rarely the use itself — it is the silence afterwards, and the decision that everything before it has been cancelled. It has not. Time clean is not deleted by what came next, and the fastest route back is telling someone today.',
    closing: 'If you slipped, say so now rather than tomorrow.',
  },
  {
    id: 21,
    title: 'Useful, not fixed',
    body: 'Waiting to be well before you help anyone is a long wait. Being fifteen days in and sitting next to someone on their first day is worth more than most advice, precisely because you have not forgotten anything yet.',
    closing: 'You have something to offer already.',
  },
  {
    id: 22,
    title: 'Progress is not linear',
    body: 'Month four is often harder than month one. The novelty has gone, the applause has stopped, and the actual work has started. A dip is not a sign the whole thing is failing. It is a fairly ordinary shape for the middle to have.',
    closing: 'A hard stretch is not a reversal.',
  },
  {
    id: 23,
    title: 'What you are actually afraid of',
    body: 'Fear usually names the wrong thing. "I cannot do this" is often "I do not want to be seen trying and failing." Getting one step closer to the real object makes it smaller, or at least makes it something you can talk about.',
    closing: 'Write down what you are really afraid of.',
  },
  {
    id: 24,
    title: 'Gratitude without performance',
    body: 'A list you do not believe is worse than no list. But there is usually one true item available, even on a bad day, and it is often unimpressive — hot water, a working phone, someone who texted back. Small and real beats large and hollow.',
    closing: 'Find one true thing. It can be small.',
  },
  {
    id: 25,
    title: 'The right amount of alone',
    body: 'Solitude and isolation feel identical from the inside and are completely different in effect. The tell is usually whether you are choosing it or defaulting to it, and whether you would answer the phone if it rang.',
    closing: 'Check whether today\'s quiet is chosen.',
  },
  {
    id: 26,
    title: 'Old places, old people',
    body: 'Some routes home are not neutral. Neither are some contacts in your phone. Rearranging your life around avoiding them is not paranoia — it is removing a decision you would rather not have to keep making well.',
    closing: 'Change one route or delete one number.',
  },
  {
    id: 27,
    title: 'Being wrong on purpose',
    body: 'Admitting a mistake early is far cheaper than defending it for a week. It also gets easier the more ordinary you make it. Most people respect it, and the ones who use it against you have told you something worth knowing.',
    closing: 'Say "I was wrong" once today, plainly.',
  },
  {
    id: 28,
    title: 'The body keeps its own schedule',
    body: 'Sleep, appetite and energy often take months to settle, and they rarely settle in step with each other. Not feeling better yet is not evidence that this is not working. Some of the repair is happening on a timescale you cannot feel.',
    closing: 'Be patient with the physical part.',
  },
  {
    id: 29,
    title: 'You are not the only difficult person',
    body: 'It is easy, in early recovery, to be handed the entire bill for every strained relationship. Some of it is genuinely yours. Some of it was always going to be complicated. Sorting which is which is what the written work is for.',
    closing: 'Take your share and no more than that.',
  },
  {
    id: 30,
    title: 'Keep going after the milestone',
    body: 'The day after a keytag can be strangely flat. The thing you were counting toward has arrived and the day still has to be lived through. Milestones are markers, not destinations — which is why there is always another one on the list.',
    closing: 'Tomorrow is day one of the next stretch.',
  },
];

/**
 * The reflection for a given day.
 *
 * Deterministic — no randomness — so the same day always shows the same
 * reflection, on every device and across restarts. The `dayOfYear` offset means
 * the sequence advances daily and the set repeats predictably rather than
 * jumping around.
 */
export function reflectionFor(day: Civil): Reflection {
  const index = (dayOfYear(day) - 1) % REFLECTIONS.length;
  return REFLECTIONS[index];
}
