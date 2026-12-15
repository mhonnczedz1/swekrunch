'use client';
import { useEffect, useRef, useState } from 'react';
import type { LessonFigures } from '@/content/figures';
import type { BuildStep } from '@/content/schema';
import { ANSWER_NOTES, HintFlow, hintsUsedOf, puzzleCheckEvent, puzzleRevealEvent } from '@/features/hints';
import type { HintLevel } from '@/features/hints';
import { BlockPuzzle, PUZZLE_COPY, canCheck, checkPlacement, sanitizePlaced } from '@/features/puzzle';
import type { PuzzleMarks } from '@/features/puzzle';
import { LESSON_COPY } from '../copy';
import { FeedbackSheet } from '../feedback';
import { StepBody, StepHeading } from './common';
import type { StepContext } from './step-context';

interface Shown {
  open: boolean;
  tone: 'ok' | 'bad';
  title: string;
  message: string;
  note?: string;
  actionLabel: string;
  advance: boolean;
}

export function BuildView({ id, step, figures, ctx }: { id: string; step: BuildStep; figures: LessonFigures; ctx: StepContext }) {
  const { puzzle } = step;
  const { draft, results } = ctx;
  const result = Object.hasOwn(results.puzzles, id) ? results.puzzles[id] : undefined;
  const locked = result?.solved === true;
  const saved = Object.hasOwn(draft.placed, id) ? sanitizePlaced(puzzle, draft.placed[id]!) : [];
  const placed = locked && saved.length === 0 ? [...puzzle.answer] : saved;
  const level: HintLevel = Object.hasOwn(draft.hints, id) ? draft.hints[id]! : 0;

  const [marks, setMarks] = useState<PuzzleMarks>(locked ? { kind: 'solved' } : { kind: 'none' });
  const [shown, setShown] = useState<Shown | null>(null);
  const attempts = useRef(result?.attempts ?? 0);
  const latest = useRef({ placed, level, locked });
  useEffect(() => {
    latest.current = { placed, level, locked };
  });
  const open = shown?.open === true;
  const ready = !locked && canCheck(puzzle, placed);

  const check = () => {
    const cur = latest.current;
    if (cur.locked || !canCheck(puzzle, cur.placed)) return;
    const outcome = checkPlacement(puzzle, cur.placed);
    attempts.current += 1;
    ctx.append(
      puzzleCheckEvent({ lesson: ctx.lessonId, puzzleId: id, correct: outcome.ok, attempt: attempts.current, level: cur.level }),
    );
    ctx.recordPuzzle(id, { solved: outcome.ok, attempts: attempts.current, hintsUsed: hintsUsedOf(cur.level), revealed: false });
    ctx.block(true);
    if (outcome.ok) {
      setMarks({ kind: 'solved' });
      setShown({ open: true, tone: 'ok', title: LESSON_COPY.rightPuzzle, message: PUZZLE_COPY.success, actionLabel: LESSON_COPY.continue, advance: true });
    } else {
      setMarks({ kind: 'problem', highlight: outcome.highlight });
      setShown({
        open: true,
        tone: 'bad',
        title: LESSON_COPY.wrong,
        message: outcome.message,
        note: outcome.highlight === null ? PUZZLE_COPY.wrongNoteMissing : PUZZLE_COPY.wrongNote,
        actionLabel: LESSON_COPY.tryAgain,
        advance: false,
      });
    }
  };
  const checkRef = useRef(check);
  useEffect(() => {
    checkRef.current = check;
  });

  const { bind } = ctx;
  useEffect(() => {
    bind({ key: id, enabled: ready, run: () => checkRef.current() });
  }, [bind, id, ready]);
  const { block } = ctx;
  useEffect(
    () => () => {
      bind(null);
      block(false);
    },
    [bind, block],
  );

  const onReveal = () => {
    if (latest.current.locked) return;
    ctx.updateDraft((d) => ({ ...d, placed: { ...d.placed, [id]: [...puzzle.answer] } }));
    setMarks({ kind: 'solved' });
    ctx.recordPuzzle(id, { solved: true, attempts: attempts.current, hintsUsed: 2, revealed: true });
    ctx.append(puzzleRevealEvent({ lesson: ctx.lessonId, puzzleId: id, checksSoFar: attempts.current }));
  };

  const close = () => {
    ctx.block(false);
    setShown((s) => (s ? { ...s, open: false } : s));
  };

  return (
    <>
      <StepHeading kicker={LESSON_COPY.kickers.build}>{puzzle.prompt}</StepHeading>
      <StepBody source={step.body} figures={figures} figure={step.figure} />
      <HintFlow
        hints={puzzle.hints}
        level={level}
        onLevel={(next) => ctx.updateDraft((d) => ({ ...d, hints: { ...d.hints, [id]: next } }))}
        onReveal={onReveal}
        answerNote={ANSWER_NOTES.puzzle}
        done={locked}
      />
      <BlockPuzzle
        puzzle={puzzle}
        placed={placed}
        onChange={(next) => {
          ctx.updateDraft((d) => ({ ...d, placed: { ...d.placed, [id]: next } }));
          setMarks({ kind: 'none' });
        }}
        marks={marks}
        locked={locked}
      />
      {shown ? (
        <FeedbackSheet
          open={open}
          tone={shown.tone}
          title={shown.title}
          message={shown.message}
          note={shown.note}
          actionLabel={shown.actionLabel}
          onAction={() => {
            close();
            if (shown.advance) ctx.advance();
          }}
          onDismiss={close}
        />
      ) : null}
    </>
  );
}
