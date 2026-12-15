import type { NewEvent } from '@/store';
import type { QuestionResponse } from '@/features/questions/types';
import { hintsUsedOf } from './levels';
import type { HintLevel } from './levels';

export function puzzleCheckEvent(a: {
  lesson: string;
  puzzleId: string;
  correct: boolean;
  attempt: number;
  level: HintLevel;
}): NewEvent<'lesson.puzzle'> {
  return {
    type: 'lesson.puzzle',
    payload: {
      lesson: a.lesson,
      puzzleId: a.puzzleId,
      correct: a.correct,
      attempt: a.attempt,
      hintsUsed: hintsUsedOf(a.level),
      revealed: false,
    },
  };
}

export function puzzleRevealEvent(a: {
  lesson: string;
  puzzleId: string;
  checksSoFar: number;
}): NewEvent<'lesson.puzzle'> {
  return {
    type: 'lesson.puzzle',
    payload: {
      lesson: a.lesson,
      puzzleId: a.puzzleId,
      correct: false,
      attempt: a.checksSoFar + 1,
      hintsUsed: 2,
      revealed: true,
    },
  };
}

export function checkAnswerEvent(a: {
  lesson: string;
  checkId: string;
  correct: boolean;
  again: boolean;
  level: HintLevel;
  response: QuestionResponse;
}): NewEvent<'lesson.check'> {
  return {
    type: 'lesson.check',
    payload: {
      lesson: a.lesson,
      checkId: a.checkId,
      correct: a.correct,
      attempt: a.again ? 2 : 1,
      again: a.again,
      hintsUsed: hintsUsedOf(a.level),
      revealed: false,
      response: a.response,
    },
  };
}

export function checkRevealEvent(a: {
  lesson: string;
  checkId: string;
  again: boolean;
}): NewEvent<'lesson.check'> {
  return {
    type: 'lesson.check',
    payload: {
      lesson: a.lesson,
      checkId: a.checkId,
      correct: false,
      attempt: a.again ? 2 : 1,
      again: a.again,
      hintsUsed: 2,
      revealed: true,
    },
  };
}
