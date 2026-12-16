import { useCallback } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { AppendableType, NewEvent } from '@/store';
import type { LessonDraft } from '../draft';
import type { LessonIO } from '../io';
import type { RunResults } from '../run';
import type { StepAction, StepContext } from './step-context';

/** Builds what the Check, Again, and Build steps get from the player. */
export function useStepContext(deps: {
  lessonId: string;
  io: LessonIO;
  draft: LessonDraft | null;
  results: RunResults;
  updateDraft: StepContext['updateDraft'];
  setLocal: Dispatch<SetStateAction<RunResults>>;
  onSaveFailed(): void;
  advance(): void;
  bind(action: StepAction | null): void;
  block(on: boolean): void;
}): StepContext | null {
  const { lessonId, io, draft, results, updateDraft, setLocal, onSaveFailed, advance, bind, block } = deps;
  const inPractice = draft?.practice != null;

  // Results go to Practice's own record while Practice runs, and to this session's results otherwise.
  const record = useCallback(
    (kind: 'checks' | 'agains' | 'puzzles', id: string, result: RunResults[typeof kind][string]) => {
      if (inPractice) {
        updateDraft((d) => (d.practice ? { ...d, practice: { ...d.practice, [kind]: { ...d.practice[kind], [id]: result } } } : d));
      } else {
        setLocal((l) => ({ ...l, [kind]: { ...l[kind], [id]: result } }));
      }
    },
    [inPractice, updateDraft, setLocal],
  );
  const append = useCallback(
    <T extends AppendableType>(event: NewEvent<T>) => {
      Promise.resolve(io.append(event)).catch(onSaveFailed);
    },
    [io, onSaveFailed],
  );

  if (!draft) return null;
  return {
    lessonId,
    draft,
    results,
    updateDraft,
    recordCheck: (id, result, again) => record(again ? 'agains' : 'checks', id, result),
    recordPuzzle: (id, result) => record('puzzles', id, result),
    append,
    advance,
    bind,
    block,
  };
}
