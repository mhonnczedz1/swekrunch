'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/ui';
import { ANSWER_NOTES, HintFlow, puzzleCheckEvent, puzzleRevealEvent } from '@/features/hints';
import type { HintLevel } from '@/features/hints';
import { BlockPuzzle, canCheck, checkPlacement } from '../index';
import type { PuzzleMarks } from '../index';
import { REFERENCE_PUZZLE } from '../testing/reference-puzzle';

type LoggedEvent = ReturnType<typeof puzzleCheckEvent> | ReturnType<typeof puzzleRevealEvent>;

function marksName(marks: PuzzleMarks): string {
  if (marks.kind === 'problem') return marks.highlight ? `problem:${marks.highlight}` : 'problem';
  return marks.kind;
}

/**
 * Dev-only lab at /dev/puzzle for the Playwright suite. It holds the puzzle state the lesson player
 * will hold later, and logs the events the builders return instead of writing them to the store.
 */
export function PuzzleLab() {
  const puzzle = REFERENCE_PUZZLE;
  const [placed, setPlaced] = useState<string[]>([]);
  const [marks, setMarks] = useState<PuzzleMarks>({ kind: 'none' });
  const [level, setLevel] = useState<HintLevel>(0);
  const [checks, setChecks] = useState(0);
  const [log, setLog] = useState<LoggedEvent[]>([]);
  // False on the server and during hydration, true after: the e2e suite waits for it.
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const locked = marks.kind === 'solved' || level === 3;

  const onChange = (next: string[]) => {
    setPlaced(next);
    setMarks({ kind: 'none' });
  };

  const onCheck = () => {
    const outcome = checkPlacement(puzzle, placed);
    const attempt = checks + 1;
    setChecks(attempt);
    setLog((l) => [
      ...l,
      puzzleCheckEvent({ lesson: 'lab', puzzleId: 'put', correct: outcome.ok, attempt, level }),
    ]);
    setMarks(outcome.ok ? { kind: 'solved' } : { kind: 'problem', highlight: outcome.highlight });
  };

  const onReveal = () => {
    setPlaced([...puzzle.answer]);
    setMarks({ kind: 'none' });
    setLog((l) => [...l, puzzleRevealEvent({ lesson: 'lab', puzzleId: 'put', checksSoFar: checks })]);
  };

  return (
    <div
      data-puzzle-lab=""
      data-hydrated={hydrated ? 'true' : 'false'}
      data-placed={placed.join(',')}
      data-marks={marksName(marks)}
      data-level={level}
      data-log={JSON.stringify(log)}
      style={{ maxWidth: 560, margin: '0 auto', padding: 'var(--space-3)' }}
    >
      <p data-prompt="" style={{ margin: '0 0 var(--space-2)' }}>
        {puzzle.prompt}
      </p>
      <BlockPuzzle puzzle={puzzle} placed={placed} onChange={onChange} marks={marks} locked={locked} />
      <HintFlow
        hints={puzzle.hints}
        level={level}
        onLevel={setLevel}
        onReveal={onReveal}
        answerNote={ANSWER_NOTES.puzzle}
        done={marks.kind === 'solved'}
      />
      <p style={{ display: 'flex', gap: 'var(--space-2)' }}>
        <Button onClick={onCheck} disabled={locked || !canCheck(puzzle, placed)}>
          Check
        </Button>
        <Button variant="quiet" onClick={() => onChange([])} disabled={locked}>
          Clear
        </Button>
      </p>
      <div aria-hidden="true" style={{ height: 1500 }} />
    </div>
  );
}
