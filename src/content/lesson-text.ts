// House-style checks over a lesson's text. Pure: no node imports, so it can run anywhere.
import type { Lesson } from './schema/index.ts';

export const WORD_BUDGET = { min: 600, max: 1300 } as const;

/** "Step 3 of 5", "Lesson 2 of 3", "Part 1 of 4". */
const STEP_COUNT = /\b(step|lesson|part)\s+\d+\s+of\s+\d+\b/i;
/** "12 min", "5 minutes". */
const TIME_LINE = /\b\d+\s*min(ute)?s?\b/i;
const LONG_DASH = /[–—]/;

/** Every string in `value` with a readable path, so an issue says where it is. */
function* strings(value: unknown, path: string): Generator<[string, string]> {
  if (typeof value === 'string') yield [path, value];
  else if (Array.isArray(value)) {
    for (const [i, item] of value.entries()) yield* strings(item, `${path}[${i}]`);
  } else if (typeof value === 'object' && value !== null) {
    for (const [key, item] of Object.entries(value)) yield* strings(item, path === '' ? key : `${path}.${key}`);
  }
}

/** Words in a markdown field: figure lines and `:::` fences don't count, and neither do bare symbols. */
export function countWords(text: string): number {
  return text
    .split('\n')
    .filter((line) => !/^\s*\[\[figure(:[\w-]+)?\]\]\s*$/.test(line) && !/^\s*:::/.test(line))
    .join(' ')
    .split(/\s+/)
    .filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

/** The fields the word budget counts: step titles, bodies, see notes, check questions, and probe answers. */
export function countedText(lesson: Lesson): string[] {
  const out: string[] = [];
  for (const step of lesson.steps) {
    if ('title' in step) out.push(step.title);
    if ('body' in step && step.body !== undefined) out.push(step.body);
    if (step.kind === 'see') for (const frame of step.frames) out.push(frame.note);
    if (step.kind === 'check') out.push(step.question);
    if (step.kind === 'probe') out.push(step.answer);
  }
  return out;
}

/** Plain messages for step-count or time lines, em or en dashes, and a word count outside the budget. `[]` when clean. */
export function lessonTextIssues(lesson: Lesson): string[] {
  const issues: string[] = [];
  for (const [path, text] of strings(lesson, '')) {
    if (STEP_COUNT.test(text)) issues.push(`${path}: step-count line ("${text.match(STEP_COUNT)?.[0]}")`);
    if (TIME_LINE.test(text)) issues.push(`${path}: time line ("${text.match(TIME_LINE)?.[0]}")`);
    if (LONG_DASH.test(text)) issues.push(`${path}: em or en dash`);
  }
  const words = countedText(lesson).reduce((sum, text) => sum + countWords(text), 0);
  if (words < WORD_BUDGET.min || words > WORD_BUDGET.max) {
    issues.push(`word count ${words} is outside ${WORD_BUDGET.min} to ${WORD_BUDGET.max}`);
  }
  return issues;
}
