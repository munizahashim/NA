/**
 * Step-work prompts.
 *
 * COPYRIGHT NOTE — READ BEFORE EDITING
 *
 * The text of the Twelve Steps is copyrighted by the fellowships that publish
 * them, as is all of their literature (Basic Text, Just for Today, A Spiritual
 * Principle a Day, It Works: How and Why). None of it is reproduced here and
 * none of it should ever be added to this file.
 *
 * What this file contains is original reflective questions, written for this app,
 * organised by step number. The step's own wording deliberately stays absent —
 * each screen tells the user to read it from their own literature, which is both
 * legally clean and how step work is actually meant to be done: with a sponsor
 * and the book in front of you.
 *
 * `theme` is a one-word plain-English handle, not a quotation.
 */

export type StepPrompt = {
  id: string;
  question: string;
  /** Optional nudge shown under the field when it is empty. */
  hint?: string;
};

export type Step = {
  number: number;
  /** Plain-language handle for the step. Not the step text. */
  theme: string;
  /** One or two sentences in the app's own voice about what this step is for. */
  intro: string;
  prompts: StepPrompt[];
};

export const STEPS: Step[] = [
  {
    number: 1,
    theme: 'Honesty',
    intro:
      'Step One is where the pretending stops. Not a performance of hitting bottom — just an honest inventory of what using has actually cost you.',
    prompts: [
      {
        id: 's1-cost',
        question: 'What has using taken from you that you would want back?',
        hint: 'Relationships, money, health, time, work, trust, years. Be specific rather than dramatic.',
      },
      {
        id: 's1-control',
        question: 'Write down a time you decided to control your use, and what actually happened.',
      },
      {
        id: 's1-unmanageable',
        question: 'Which parts of your life had stopped being manageable, and how did that show up day to day?',
        hint: 'The small things often say more than the big ones. Unopened post. Cancelled plans.',
      },
      {
        id: 's1-resistance',
        question: 'What part of admitting this still feels like giving something up?',
      },
    ],
  },
  {
    number: 2,
    theme: 'Hope',
    intro:
      'Step Two is about whether change is possible at all. It does not require you to believe anything in particular — only to stop insisting that nothing could help.',
    prompts: [
      {
        id: 's2-evidence',
        question: 'Where have you already seen evidence that people recover?',
        hint: 'Someone in a meeting, someone in your family, someone you barely know.',
      },
      {
        id: 's2-belief',
        question: 'What do you currently believe about your own chances, honestly?',
      },
      {
        id: 's2-openness',
        question: 'What would it take for you to be open to help rather than braced against it?',
      },
      {
        id: 's2-language',
        question:
          'If the spiritual language of the programme is hard for you, what words would you use instead?',
        hint: 'Plenty of people work these steps without ever settling that question. You are allowed to.',
      },
    ],
  },
  {
    number: 3,
    theme: 'Willingness',
    intro:
      'Step Three turns hope into a decision. In practice it usually looks less like a revelation and more like taking suggestions you would previously have argued with.',
    prompts: [
      {
        id: 's3-control',
        question: 'What are you still trying to control that keeps not working?',
      },
      {
        id: 's3-suggestion',
        question: 'Name a suggestion you have been given and resisted. What is the resistance protecting?',
      },
      {
        id: 's3-today',
        question: 'What would turning this over actually change about tomorrow morning?',
        hint: 'Keep it concrete. A phone call you make. A place you do not go.',
      },
    ],
  },
  {
    number: 4,
    theme: 'Inventory',
    intro:
      'Step Four is written, not thought about. Its purpose is not to convict you — it is to get the material out of your head and onto paper where it can be looked at.',
    prompts: [
      {
        id: 's4-resentments',
        question: 'List your resentments. For each: what happened, and what of yours it touched.',
        hint: 'Pride, security, relationships, ambitions, self-worth. Take them one at a time.',
      },
      {
        id: 's4-fears',
        question: 'List your fears. Which ones have been driving decisions without your permission?',
      },
      {
        id: 's4-harm',
        question: 'Where have you harmed other people? Write it plainly, without the explanation.',
        hint: 'The explanations are usually what kept it going. Leave them out for now.',
      },
      {
        id: 's4-patterns',
        question: 'Read back what you have written. What pattern repeats?',
      },
      {
        id: 's4-assets',
        question: 'What is genuinely good in you that survived all of this?',
        hint: 'This is part of an honest inventory, not a consolation prize.',
      },
    ],
  },
  {
    number: 5,
    theme: 'Disclosure',
    intro:
      'Step Five is saying it out loud to another person. The relief usually comes from discovering that being fully known did not end the relationship.',
    prompts: [
      {
        id: 's5-who',
        question: 'Who are you going to read this to, and when?',
        hint: 'A sponsor, usually. Put an actual date on it.',
      },
      {
        id: 's5-withholding',
        question: 'What are you most tempted to leave out?',
        hint: 'That is generally the part that matters most.',
      },
      {
        id: 's5-after',
        question: 'After you did it: what was different from what you expected?',
      },
    ],
  },
  {
    number: 6,
    theme: 'Readiness',
    intro:
      'Step Six is noticing that some of what you found in Step Four you are not actually ready to part with, and being honest about that instead of pretending otherwise.',
    prompts: [
      {
        id: 's6-useful',
        question: 'Which of your defects has been useful to you? What does it get you?',
      },
      {
        id: 's6-unready',
        question: 'Which one are you not ready to give up, and why not?',
      },
      {
        id: 's6-cost',
        question: 'What is that one still costing the people around you?',
      },
    ],
  },
  {
    number: 7,
    theme: 'Humility',
    intro:
      'Step Seven is asking for the change rather than engineering it. Humility here means accurate, not small.',
    prompts: [
      {
        id: 's7-ask',
        question: 'What are you asking to have changed, in your own words?',
      },
      {
        id: 's7-humility',
        question: 'What does humility mean to you, separate from humiliation?',
      },
      {
        id: 's7-practice',
        question: 'What is one thing you can practise this week instead of waiting to feel different?',
      },
    ],
  },
  {
    number: 8,
    theme: 'Accountability',
    intro:
      'Step Eight is a list and a willingness — nothing more. You are not making amends yet, so do not let the fear of Step Nine stop you writing the name down.',
    prompts: [
      {
        id: 's8-list',
        question: 'Who did you harm? Write the list without editing it for difficulty.',
      },
      {
        id: 's8-hardest',
        question: 'Whose name was hardest to write, and what is behind that?',
      },
      {
        id: 's8-self',
        question: 'Are you on your own list? What would you owe yourself?',
      },
      {
        id: 's8-unwilling',
        question: 'Who are you not willing to approach yet? Leave them here and come back.',
      },
    ],
  },
  {
    number: 9,
    theme: 'Amends',
    intro:
      'Step Nine is action, taken with guidance. The test of an amend is whether it helps the person you harmed — not whether it makes you feel forgiven.',
    prompts: [
      {
        id: 's9-plan',
        question: 'Pick one person. What is the specific amend, and what have you agreed with your sponsor?',
        hint: 'Do not do this one alone. An unplanned amend can cause fresh harm.',
      },
      {
        id: 's9-harmful',
        question: 'Where would a direct amend injure someone? What is the alternative?',
      },
      {
        id: 's9-changed',
        question: 'What behaviour has to change for this amend to mean anything?',
      },
      {
        id: 's9-outcome',
        question: 'After: what happened, and can you accept it if it was not what you hoped?',
      },
    ],
  },
  {
    number: 10,
    theme: 'Daily practice',
    intro:
      'Step Ten is Step Four at a survivable size, done often enough that nothing has time to build up.',
    prompts: [
      {
        id: 's10-today',
        question: 'Where were you wrong today, and did you say so?',
      },
      {
        id: 's10-pattern',
        question: 'What is the resentment you keep having to look at again?',
      },
      {
        id: 's10-right',
        question: 'What did you do right today? Do not skip this one.',
      },
    ],
  },
  {
    number: 11,
    theme: 'Contact',
    intro:
      'Step Eleven is a practice, whatever you understand it to be pointed at. Consistency matters more here than sincerity.',
    prompts: [
      {
        id: 's11-practice',
        question: 'What does your practice actually consist of? Be concrete.',
        hint: 'Sitting quietly. Reading. Walking. Prayer. Ten minutes counts.',
      },
      {
        id: 's11-quiet',
        question: 'What happens when you sit still without a distraction?',
      },
      {
        id: 's11-guidance',
        question: 'What decision are you currently trying to force? What would waiting look like?',
      },
    ],
  },
  {
    number: 12,
    theme: 'Carrying it',
    intro:
      'Step Twelve is what keeps the rest alive. Being useful to someone newer is not charity — it is maintenance.',
    prompts: [
      {
        id: 's12-service',
        question: 'What service are you doing right now, however small?',
        hint: 'Making coffee, unlocking the room, answering the phone. It all counts.',
      },
      {
        id: 's12-newcomer',
        question: 'What do you wish someone had said to you in your first week?',
      },
      {
        id: 's12-practice',
        question: 'Where in your life outside meetings are these principles hardest to apply?',
      },
      {
        id: 's12-story',
        question: 'What part of your story is most useful to someone else?',
      },
    ],
  },
];

export function getStep(n: number): Step | undefined {
  return STEPS.find((s) => s.number === n);
}

export const STEP_LITERATURE_NOTE =
  'This app does not reproduce the Twelve Steps or any fellowship literature — that text is ' +
  'copyrighted by the fellowships. Read the step itself from your own book, then use these ' +
  'questions alongside it. Step work goes better with a sponsor than alone.';
