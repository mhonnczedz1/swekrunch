import { useEffect } from 'react';
import type { LessonFigures } from '@/content/figures';
import type { Lesson, RuleStep } from '@/content/schema';
import { MdBody, MdInline } from '@/features/md/md';
import { Card, Kicker, ButtonLink } from '@/ui';
import { LESSON_COPY } from '../copy';
import { useLessonIO } from '../io';
import styles from '../player.module.css';
import { StepBody } from './common';

export function RuleView(props: {
  step: RuleStep;
  lessonId: string;
  unitTitle: string;
  questions: Lesson['questions'];
  figures: LessonFigures;
  /** Rule IDs already saved during this player's mount, so a revisit doesn't save again. */
  savedRules: Set<string>;
  onSaveFailed(): void;
}) {
  const { step, lessonId, unitTitle, questions, figures, savedRules, onSaveFailed } = props;
  const io = useLessonIO();
  const cheatSheet = io.useView('cheatSheet');
  useEffect(() => {
    if (savedRules.has(step.id) || !cheatSheet) return; // wait for the view, so a rule saved before isn't saved again
    savedRules.add(step.id);
    if (cheatSheet.rules.some((r) => r.ruleId === step.id)) return;
    Promise.resolve(io.append({ type: 'heuristic.saved', payload: { lesson: lessonId, ruleId: step.id } })).catch(onSaveFailed);
  }, [io, cheatSheet, lessonId, step.id, savedRules, onSaveFailed]);

  // The view can load after the learner has already left (a fast tap on "Open cheat sheet", or a slow device).
  // The screen says the rule is saved, so save it on the way out when the check above never ran. The view
  // counts a repeated save once, so the worst case is one extra event.
  useEffect(
    () => () => {
      if (savedRules.has(step.id)) return;
      savedRules.add(step.id);
      Promise.resolve(io.append({ type: 'heuristic.saved', payload: { lesson: lessonId, ruleId: step.id } })).catch(onSaveFailed);
    },
    [io, lessonId, step.id, savedRules, onSaveFailed],
  );

  return (
    <>
      <div className={styles.kick}>
        <Kicker>{LESSON_COPY.kickers.rule}</Kicker>
      </div>
      <Card className={styles.rule}>
        <Kicker tone="muted">{unitTitle}</Kicker>
        <h1 tabIndex={-1} className={styles.ruleText}>
          <MdInline source={step.text} />
        </h1>
        <StepBody source={step.body ?? ''} figures={figures} figure={step.figure} extra={step.figures} place="after" />
      </Card>
      <div className={styles.saved}>
        <span className={styles.savedOk}>{LESSON_COPY.rule.saved}</span>
        <ButtonLink href="/cheat-sheet" variant="secondary">
          {LESSON_COPY.rule.open}
        </ButtonLink>
      </div>
      {questions.length > 0 ? (
        <section aria-labelledby="common-questions">
          <h2 id="common-questions" className={styles.h2}>
            {LESSON_COPY.rule.questions}
          </h2>
          {questions.map((q, i) => (
            <details key={i} className={styles.details}>
              <summary>
                <MdInline source={q.q} />
              </summary>
              <MdBody source={q.a} figures={figures} />
            </details>
          ))}
        </section>
      ) : null}
    </>
  );
}
