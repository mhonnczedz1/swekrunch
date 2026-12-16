'use client';

import { useState } from 'react';
import { Choice } from '@/ui';
import { MdInline } from '@/features/md/md';
import { inlineText } from '@/features/md/inline-text';
import { answerOf, type Gradable, type Grade } from './grade';
import { seededOrder } from './shuffle';
import type { QuestionResponse } from './types';
import styles from './question-view.module.css';

interface Props {
  question: Gradable;
  /** `${checkId}:1`, or `${checkId}:again`. */
  seed: string;
  response: QuestionResponse | null;
  onResponse(r: QuestionResponse): void;
  /** Set once answered: inputs lock and marks show. */
  final: Grade | null;
  /** Marks the right answer without a pick. */
  revealed?: boolean;
}

export function QuestionView(props: Props) {
  const { question } = props;
  if (question.format === 'match') return <MatchView {...props} />;
  return <ChoiceView {...props} />;
}

function ChoiceView({ question, seed, response, onResponse, final, revealed }: Props) {
  const locked = final !== null || !!revealed;
  const marks = locked;
  const label = inlineText(question.question);

  if (question.format === 'truefalse') {
    return (
      <div role="group" aria-label={label} className={styles.stack}>
        {([true, false] as const).map((value) => (
          <Choice
            key={String(value)}
            selected={response === value}
            result={marks ? resultFor(value === question.answer, response === value) : undefined}
            disabled={locked}
            onClick={() => onResponse(value)}
          >
            {value ? 'True' : 'False'}
          </Choice>
        ))}
      </div>
    );
  }

  if (question.format === 'match') return null;
  const options = seededOrder(question.options.length, seed).map((i) => question.options[i]);
  return (
    <div role="group" aria-label={label} className={styles.stack}>
      {options.map((o) => (
        <Choice
          key={o.id}
          selected={response === o.id}
          result={marks ? resultFor(o.id === question.answer, response === o.id) : undefined}
          disabled={locked}
          onClick={() => onResponse(o.id)}
        >
          <MdInline source={o.text} />
        </Choice>
      ))}
    </div>
  );
}

/** The right answer is always marked right; a wrong pick is marked wrong; the rest stay plain. */
function resultFor(isAnswer: boolean, picked: boolean): 'right' | 'wrong' | undefined {
  if (isAnswer) return 'right';
  return picked ? 'wrong' : undefined;
}

function MatchView({ question, seed, response, onResponse, final, revealed }: Props) {
  const [pending, setPending] = useState<number | null>(null);
  if (question.format !== 'match') return null;
  const { pairs } = question;
  const locked = final !== null || !!revealed;
  const current: Record<string, string> = revealed
    ? (answerOf(question) as Record<string, string>)
    : typeof response === 'object' && response !== null
      ? response
      : {};
  const rightOrder = seededOrder(pairs.length, seed);

  // Badges number the pairs; a left item and its right match share one.
  const leftBadge = new Map<number, number>();
  const rightBadge = new Map<number, number>();
  Object.keys(current).forEach((l, n) => {
    leftBadge.set(Number(l), n + 1);
    rightBadge.set(Number(current[l]), n + 1);
  });

  function pair(l: number, r: number | null) {
    const next: Record<string, string> = {};
    for (const [k, v] of Object.entries(current)) {
      if (k !== String(l) && v !== String(r)) next[k] = v;
    }
    if (r !== null) next[String(l)] = String(r);
    setPending(null);
    onResponse(next);
  }

  function tapLeft(l: number) {
    if (leftBadge.has(l)) pair(l, null);
    else setPending(pending === l ? null : l);
  }

  function tapRight(r: number) {
    if (pending !== null) pair(pending, r);
  }

  const mark = (l: number) =>
    locked ? (current[String(l)] === String(l) ? ('right' as const) : ('wrong' as const)) : undefined;

  return (
    <>
      <div role="group" aria-label={inlineText(question.question)} className={styles.match}>
        <ul className={styles.col}>
          {pairs.map((p, l) => (
            <li key={l} className={styles.row}>
              <Choice
                className={styles.item}
                selected={pending === l}
                result={mark(l)}
                disabled={locked}
                onClick={() => tapLeft(l)}
              >
                <Badge n={leftBadge.get(l)} />
                <MdInline source={p.left} />
              </Choice>
              {!locked && (
                <label className={styles.rowsel}>
                  <span>Match for {inlineText(p.left)}</span>
                  <select
                    aria-label={`Match for ${inlineText(p.left)}`}
                    value={current[String(l)] ?? ''}
                    onChange={(e) => pair(l, e.target.value === '' ? null : Number(e.target.value))}
                  >
                    <option value="">Choose a match</option>
                    {rightOrder.map((r) => (
                      <option key={r} value={String(r)}>
                        {inlineText(pairs[r].right)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </li>
          ))}
        </ul>
        <ul className={styles.col}>
          {rightOrder.map((r) => (
            <li key={r}>
              <Choice className={styles.item} selected={false} disabled={locked} onClick={() => tapRight(r)}>
                <Badge n={rightBadge.get(r)} />
                <MdInline source={pairs[r].right} />
              </Choice>
            </li>
          ))}
        </ul>
      </div>
      {final && final.wrongPairs.length > 0 && (
        <div className={styles.rm}>
          <div className={styles.rmKicker}>Right match</div>
          {final.wrongPairs.map((l) => (
            <div key={l} className={styles.pairline}>
              <b>{inlineText(pairs[l].left)}</b> goes with <b>{inlineText(pairs[l].right)}</b>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function Badge({ n }: { n: number | undefined }) {
  if (n === undefined) return null;
  return (
    <span aria-hidden="true" className={styles.badge}>
      {n}
    </span>
  );
}
