import type { CheckStep, Question } from '@/content/schema';
import type { QuestionResponse } from './types';

export type Gradable = Question | CheckStep;

export interface Grade {
  correct: boolean;
  /** The picked option's explanation for choice, the question's otherwise. */
  why: string;
  /** Left indexes (authored order) whose pair is wrong or missing. */
  wrongPairs: number[];
}

function isPairs(r: QuestionResponse | null): r is Record<string, string> {
  return typeof r === 'object' && r !== null;
}

export function grade(q: Gradable, r: QuestionResponse): Grade {
  if (q.format === 'truefalse') return { correct: r === q.answer, why: q.why, wrongPairs: [] };
  if (q.format === 'match') {
    const wrongPairs: number[] = [];
    q.pairs.forEach((_, i) => {
      if (!isPairs(r) || r[String(i)] !== String(i)) wrongPairs.push(i);
    });
    return { correct: wrongPairs.length === 0, why: q.why, wrongPairs };
  }
  const picked = q.options.find((o) => o.id === r);
  return { correct: r === q.answer, why: picked?.why ?? '', wrongPairs: [] };
}

export function isComplete(q: Gradable, r: QuestionResponse | null): boolean {
  if (r === null) return false;
  if (q.format === 'truefalse') return typeof r === 'boolean';
  if (q.format === 'match') {
    if (!isPairs(r)) return false;
    const rights = q.pairs.map((_, i) => r[String(i)]);
    return rights.every((v) => v !== undefined) && new Set(rights).size === rights.length;
  }
  return typeof r === 'string';
}

export function answerOf(q: Gradable): QuestionResponse {
  if (q.format === 'truefalse') return q.answer;
  if (q.format === 'match') return Object.fromEntries(q.pairs.map((_, i) => [String(i), String(i)]));
  return q.answer;
}
