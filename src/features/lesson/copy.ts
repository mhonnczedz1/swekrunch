import type { PlayerStep } from './run';

/** Every fixed string the lesson player shows. */
export const LESSON_COPY = {
  exit: 'Exit lesson (progress is saved)',
  progress: 'Lesson progress',
  back: 'Back',
  skip: 'Skip for now',
  check: 'Check',
  continue: 'Continue',
  finish: 'Finish lesson',
  saveFailed: "Progress couldn't be saved on this device.",
  seeGate: 'Step through to the end to continue.',
  probeGate: 'Reveal the answer to continue.',
  seePrev: 'Previous',
  seeNext: 'Next',
  seePrevName: 'Previous frame',
  seeNextName: 'Next frame',
  kickers: {
    explain: 'Explain',
    see: 'See it',
    check: 'Check',
    again: 'One more time',
    build: 'Build',
    example: 'Worked example',
    probe: 'The interviewer asks',
    rule: 'Rule of thumb',
    workshop: 'Workshop',
  },
  stepLabels: {
    hook: 'Hook',
    explain: 'Explain',
    see: 'See it',
    check: 'Check',
    build: 'Build',
    example: 'Worked example',
    probe: 'Probe',
    rule: 'Rule of thumb',
    workshop: 'Workshop',
    again: 'Again',
  },
  rightCheck: 'Nice.',
  rightPuzzle: 'That works.',
  wrong: 'Not quite.',
  missedNote: 'This one comes back at the end.',
  againMissedNote: 'This goes into your review deck.',
  tryAgain: 'Try again',
  probe: {
    reveal: 'Reveal a strong answer',
    covers: 'A strong answer covers',
    rate: 'How did you do?',
    ratings: { missed: 'Missed it', partly: 'Partly', nailed: 'Nailed it' },
    noted: 'Noted. This probe comes back in your next review.',
    nice: 'Nice. This one stays out of your next review.',
  },
  rule: {
    saved: 'Saved to your cheat sheet',
    open: 'Open cheat sheet',
    questions: 'Common questions',
  },
  exampleTabs: 'Example language',
  finish_: {
    built: 'Lesson built',
    practiceDone: 'Practice done',
    floorUp: 'Floor 1 is up. Your first review comes back tomorrow.',
    practiceNote: "Practice doesn't change your floors.",
    toPath: 'Back to path',
  },
  workshop: "This tool opens here once it's built. For now, read the step and continue.",
} as const;

export function stepLabel(kind: PlayerStep['kind']): string {
  return LESSON_COPY.stepLabels[kind];
}

/** "<n> rule(s) saved to your cheat sheet · " */
export function rulesSaved(n: number): string {
  return `${n} ${n === 1 ? 'rule' : 'rules'} saved to your cheat sheet · `;
}

/** "<unit title>: <built> of <total> built" */
export function unitBuilt(title: string, built: number, total: number): string {
  return `${title}: ${built} of ${total} built`;
}
