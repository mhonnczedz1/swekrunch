'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import type { PuzzleShape } from '@/content/puzzle-rules';
import { PUZZLE_COPY, announce, blockLabel } from './copy';
import type { AnnounceEvent } from './copy';
import { bankIds, dropCarry, moveCarry, pickUp, previewOrder, toggleTap } from './model';
import type { Carry } from './model';
import { pseudoTokens } from './pseudo';
import styles from './block-puzzle.module.css';

export type PuzzleMarks =
  | { kind: 'none' }
  | { kind: 'solved' }
  | { kind: 'problem'; highlight: string | null };

export interface BlockPuzzleProps {
  puzzle: PuzzleShape;
  placed: readonly string[];
  /** The caller resets marks to 'none' on a change. */
  onChange(placed: string[]): void;
  marks: PuzzleMarks;
  /** Solved or revealed: read-only. */
  locked: boolean;
}

function PseudoText({ text }: { text: string }) {
  return (
    <span className={styles.txt}>
      {pseudoTokens(text).map((t, i) =>
        t.kw ? (
          <span key={i} data-kw="" className={styles.kw}>
            {t.text}
          </span>
        ) : (
          t.text
        ),
      )}
    </span>
  );
}

export function BlockPuzzle({ puzzle, placed, onChange, marks, locked }: BlockPuzzleProps) {
  const [carryState, setCarry] = useState<Carry | null>(null);
  const carry = locked ? null : carryState; // a lock ends any carry
  const [message, setMessage] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const moving = useRef(false);

  const textOf = (id: string) => puzzle.blocks.find((b) => b.id === id)?.text ?? '';
  const indentOf = (id: string) => puzzle.blocks.find((b) => b.id === id)?.indent ?? 0;

  const preview = carry ? previewOrder(placed, carry) : null;
  const answer = preview ? preview.answer : placed;
  const bank = bankIds(puzzle, answer);

  // The carried block may switch lists on a move. Put focus back on it, then allow blur-cancel again.
  useLayoutEffect(() => {
    if (carry) {
      rootRef.current?.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(carry.id)}"]`)?.focus();
    }
    moving.current = false;
  }, [carry]);

  const say = (e: AnnounceEvent) => setMessage(announce(e));

  const cancel = (c: Carry) => {
    setCarry(null);
    say({ kind: 'cancelled', text: textOf(c.id) });
  };

  const onClick = (event: MouseEvent, id: string) => {
    if (locked || event.detail === 0) return;
    const next = toggleTap(placed, id);
    const added = next.length > placed.length;
    onChange(next);
    say(
      added
        ? { kind: 'added', text: textOf(id), position: next.length, count: next.length }
        : { kind: 'removed', text: textOf(id) },
    );
  };

  const onKeyDown = (event: KeyboardEvent, id: string) => {
    if (locked) return;
    const confirm = event.key === 'Enter' || event.key === ' ';
    if (!carry) {
      if (!confirm) return;
      event.preventDefault();
      const next = pickUp(placed, id);
      const count = next.from === 'bank' ? placed.length + 1 : placed.length;
      moving.current = true;
      setCarry(next);
      say({ kind: 'picked', text: textOf(id), target: next.to, count });
      return;
    }
    if (carry.id !== id) return;
    if (confirm) {
      event.preventDefault();
      const next = dropCarry(placed, carry);
      setCarry(null);
      onChange(next);
      say({ kind: 'dropped', text: textOf(id), target: carry.to, count: next.length });
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cancel(carry);
    } else if (['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      const dir = event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? 'up' : 'down';
      const next = moveCarry(carry, placed, dir);
      moving.current = true;
      setCarry(next);
      const count = previewOrder(placed, next).answer.length;
      say({ kind: 'moved', target: next.to, count });
    }
  };

  const onBlur = (id: string) => {
    if (carry && carry.id === id && !moving.current) cancel(carry);
  };

  const renderBlock = (id: string, where: 'answer' | 'bank', position: number) => {
    const text = textOf(id);
    const inAnswer = where === 'answer';
    const mark =
      inAnswer && marks.kind === 'solved'
        ? 'good'
        : marks.kind === 'problem' && marks.highlight === id && inAnswer
          ? 'problem'
          : undefined;
    const carrying = carry?.id === id;
    const label = inAnswer
      ? blockLabel(text, { in: 'answer', position: position + 1, count: answer.length })
      : blockLabel(text, { in: 'bank' });
    const classes = [
      styles.blk,
      mark === 'good' && styles.good,
      mark === 'problem' && styles.bad,
      !inAnswer && locked && styles.done,
    ]
      .filter(Boolean)
      .join(' ');
    return (
      <button
        type="button"
        data-block-id={id}
        data-mark={mark}
        data-carrying={carrying ? '' : undefined}
        aria-disabled={locked ? 'true' : undefined}
        aria-label={mark === 'problem' ? `${label}. ${PUZZLE_COPY.problem}` : label}
        className={classes}
        style={inAnswer ? ({ '--indent': indentOf(id) } as React.CSSProperties) : undefined}
        onClick={(e) => onClick(e, id)}
        onKeyDown={(e) => onKeyDown(e, id)}
        onBlur={() => onBlur(id)}
      >
        {inAnswer && !locked && (
          <span aria-hidden="true" className={styles.grip}>
            ⋮⋮
          </span>
        )}
        <PseudoText text={text} />
        {mark === 'problem' && (
          <>
            <span aria-hidden="true" className={`${styles.mark} ${styles.markBad}`}>
              ✕
            </span>
            <span className="visually-hidden">{PUZZLE_COPY.problem}</span>
          </>
        )}
        {mark === 'good' && (
          <span aria-hidden="true" className={`${styles.mark} ${styles.markGood}`}>
            ✓
          </span>
        )}
      </button>
    );
  };

  return (
    <div ref={rootRef} className={styles.puzzle}>
      <ol
        aria-label={PUZZLE_COPY.answerLabel}
        className={`${styles.slots} ${locked ? styles.locked : ''}`}
      >
        {answer.length === 0 ? (
          <li className={styles.emptyCopy}>
            <p>{PUZZLE_COPY.empty}</p>
            <p>{PUZZLE_COPY.emptyKeys}</p>
          </li>
        ) : (
          answer.map((id, i) => (
            <li key={id} className={styles.slot}>
              {renderBlock(id, 'answer', i)}
            </li>
          ))
        )}
      </ol>
      <ul aria-label={PUZZLE_COPY.bankLabel} className={`${styles.bank} ${preview?.overBank ? styles.over : ''}`}>
        {bank.map((id) => (
          <li key={id} className={styles.bankItem}>
            {renderBlock(id, 'bank', 0)}
          </li>
        ))}
      </ul>
      <div aria-live="assertive" className="visually-hidden">
        {message}
      </div>
    </div>
  );
}
