'use client';
import { useEffect, useRef, useState } from 'react';
import type { LessonFigures } from '@/content/figures';
import { ANSWER_NOTES, HintFlow, checkAnswerEvent, checkRevealEvent, hintsUsedOf } from '@/features/hints';
import type { HintLevel } from '@/features/hints';
import { inlineText } from '@/features/md/inline-text';
import { MdInline } from '@/features/md/md';
import { QuestionView } from '@/features/questions/question-view';
import { grade, isComplete } from '@/features/questions/grade';
import type { Gradable, Grade } from '@/features/questions/grade';
import type { QuestionResponse } from '@/features/questions/types';
import { LESSON_COPY } from '../copy';
import { FeedbackSheet } from '../feedback';
import type { PlayerStep } from '../run';
import { StepBody, StepHeading } from './common';
import type { StepContext } from './step-context';

type CheckLike = Extract<PlayerStep, { kind: 'check' | 'again' }>;

export function CheckView({ ps, figures, ctx }: { ps: CheckLike; figures: LessonFigures; ctx: StepContext }) {
  const again = ps.kind === 'again';
  const q: Gradable = again ? ps.question : ps.step;
  const checkId = ps.step.id;
  const { draft, results } = ctx;
  const map = again ? results.agains : results.checks;
  const result = Object.hasOwn(map, checkId) ? map[checkId] : undefined;
  const picked = Object.hasOwn(draft.picks, ps.key) ? draft.picks[ps.key]! : null;
  const response: QuestionResponse | null = result ? result.response : picked;
  const level: HintLevel = Object.hasOwn(draft.hints, ps.key) ? draft.hints[ps.key]! : 0;
  const revealed = result?.revealed === true;
  const final: Grade | null = result && !revealed && result.response !== null ? grade(q, result.response) : null;

  const [dialog, setDialog] = useState<{ open: boolean; g: Grade } | null>(null);
  const done = useRef(result !== undefined);
  const open = dialog?.open === true;

  const canCheck = !result && isComplete(q, response);
  const latest = useRef({ response, level });
  useEffect(() => {
    latest.current = { response, level };
  });

  const check = () => {
    const r = latest.current.response;
    if (done.current || r === null || !isComplete(q, r)) return;
    done.current = true;
    const g = grade(q, r);
    const lv = latest.current.level;
    ctx.recordCheck(checkId, { correct: g.correct, response: r, hintsUsed: hintsUsedOf(lv), revealed: false }, again);
    ctx.append(checkAnswerEvent({ lesson: ctx.lessonId, checkId, correct: g.correct, again, level: lv, response: r }));
    ctx.block(true);
    setDialog({ open: true, g });
  };
  const checkRef = useRef(check);
  useEffect(() => {
    checkRef.current = check;
  });

  const { bind } = ctx;
  useEffect(() => {
    bind({ key: ps.key, enabled: canCheck, run: () => checkRef.current() });
  }, [bind, ps.key, canCheck]);
  const { block } = ctx;
  useEffect(
    () => () => {
      bind(null);
      block(false);
    },
    [bind, block],
  );

  const onReveal = () => {
    if (done.current) return;
    done.current = true;
    ctx.recordCheck(checkId, { correct: false, response: null, hintsUsed: 2, revealed: true }, again);
    ctx.append(checkRevealEvent({ lesson: ctx.lessonId, checkId, again }));
  };

  const title = <MdInline source={again ? ps.question.question : ps.step.question} />;
  const body = again ? '' : ps.step.body;
  const figure = again ? undefined : ps.step.figure;
  const g = dialog?.g;

  return (
    <>
      <StepHeading kicker={again ? LESSON_COPY.kickers.again : LESSON_COPY.kickers.check}>{title}</StepHeading>
      <StepBody source={body} figures={figures} figure={figure} />
      {again ? null : (
        <HintFlow
          hints={ps.step.hints}
          level={level}
          onLevel={(next) => ctx.updateDraft((d) => ({ ...d, hints: { ...d.hints, [ps.key]: next } }))}
          onReveal={onReveal}
          answerNote={ANSWER_NOTES.check}
          done={result !== undefined}
        />
      )}
      <QuestionView
        question={q}
        seed={again ? `${checkId}:again` : `${checkId}:1`}
        response={response}
        onResponse={(r) => ctx.updateDraft((d) => ({ ...d, picks: { ...d.picks, [ps.key]: r } }))}
        final={final}
        revealed={revealed}
      />
      {g ? (
        <FeedbackSheet
          open={open}
          tone={g.correct ? 'ok' : 'bad'}
          title={g.correct ? LESSON_COPY.rightCheck : LESSON_COPY.wrong}
          message={inlineText(g.why)}
          note={g.correct ? undefined : again ? LESSON_COPY.againMissedNote : LESSON_COPY.missedNote}
          actionLabel={LESSON_COPY.continue}
          onAction={() => {
            ctx.block(false);
            setDialog({ open: false, g });
            ctx.advance();
          }}
          onDismiss={() => {
            ctx.block(false);
            setDialog({ open: false, g });
          }}
        />
      ) : null}
    </>
  );
}
