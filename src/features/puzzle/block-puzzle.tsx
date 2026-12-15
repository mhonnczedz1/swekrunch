'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CSSProperties, KeyboardEvent, MouseEvent, ReactNode } from 'react';
import type { PuzzleShape } from '@/content/puzzle-rules';
import { PUZZLE_COPY, announce, blockLabel } from './copy';
import type { AnnounceEvent } from './copy';
import { BANK_PLACEHOLDER_PX } from './drag';
import { bankIds, dropCarry, moveCarry, moveTo, pickUp, previewOrder, removeId, toggleTap } from './model';
import type { Carry } from './model';
import { pseudoTokens } from './pseudo';
import { useBlockDrag } from './use-block-drag';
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
  const answerRef = useRef<HTMLOListElement>(null);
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

  const tap = (id: string) => {
    const next = toggleTap(placed, id);
    const added = next.length > placed.length;
    onChange(next);
    say(
      added
        ? { kind: 'added', text: textOf(id), position: next.length, count: next.length }
        : { kind: 'removed', text: textOf(id) },
    );
  };

  const onDrop = (id: string, target: number | 'bank') => {
    if (target === 'bank') {
      if (!placed.includes(id)) return; // a bank block dropped outside stays where it was
      const next = removeId(placed, id);
      onChange(next);
      say({ kind: 'dropped', text: textOf(id), target: 'bank', count: next.length });
      return;
    }
    const next = moveTo(placed, id, target);
    if (next.join('\u0000') !== placed.join('\u0000')) onChange(next);
    say({ kind: 'dropped', text: textOf(id), target: next.indexOf(id), count: next.length });
  };

  const { onPointerDown, consumeClick, drag } = useBlockDrag({ answerRef, placed, locked, onDrop, onTap: tap });

  const onClick = (event: MouseEvent, id: string) => {
    // A pointer gesture already acted (tap or drop). Keyboard activation (detail 0) is handled on keydown.
    if (locked || event.detail === 0 || consumeClick()) return;
    tap(id);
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
    const isSource = drag?.id === id;
    const label = inAnswer
      ? blockLabel(text, { in: 'answer', position: position + 1, count: answer.length })
      : blockLabel(text, { in: 'bank' });
    const classes = [
      styles.blk,
      mark === 'good' && styles.good,
      mark === 'problem' && styles.bad,
      !inAnswer && locked && styles.done,
      isSource && !inAnswer && styles.dim,
    ]
      .filter(Boolean)
      .join(' ');
    return (
      <button
        type="button"
        data-block-id={id}
        data-mark={mark}
        data-carrying={carrying ? '' : undefined}
        data-source={isSource ? '' : undefined}
        aria-disabled={locked ? 'true' : undefined}
        aria-label={mark === 'problem' ? `${label}. ${PUZZLE_COPY.problem}` : label}
        className={classes}
        style={inAnswer ? ({ '--indent': indentOf(id) } as CSSProperties) : undefined}
        onPointerDown={(e) => onPointerDown(e, id)}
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

  // While dragging, the source stays in the list but hidden (from the answer), and a placeholder opens
  // at the drop index, counted among the other answer blocks.
  const placeholder = drag?.placeholder ?? null;
  const placeholderHeight = drag && answer.includes(drag.id) ? drag.ghost.height : BANK_PLACEHOLDER_PX;
  const answerItems: ReactNode[] = [];
  const placeholderItem = (
    // A new key per index, so React inserts the placeholder without moving the other items. Moving the
    // hidden source block in the DOM would make the browser drop its pointer capture.
    <li key={`\u0000placeholder-${placeholder}`} aria-hidden="true" className={styles.slot}>
      <div className={styles.ph} style={{ height: placeholderHeight }} />
    </li>
  );
  let others = 0;
  answer.forEach((id, i) => {
    if (drag?.id === id) {
      answerItems.push(
        <li key={id} className={`${styles.slot} ${styles.gone}`}>
          {renderBlock(id, 'answer', i)}
        </li>,
      );
      return;
    }
    if (placeholder === others) answerItems.push(placeholderItem);
    others += 1;
    answerItems.push(
      <li key={id} className={styles.slot}>
        {renderBlock(id, 'answer', i)}
      </li>,
    );
  });
  if (placeholder !== null && placeholder === others) answerItems.push(placeholderItem);

  return (
    <div ref={rootRef} className={styles.puzzle}>
      <ol
        ref={answerRef}
        aria-label={PUZZLE_COPY.answerLabel}
        className={`${styles.slots} ${locked ? styles.locked : ''} ${placeholder !== null ? styles.slotsOver : ''}`}
      >
        {answer.length === 0 && placeholder === null ? (
          <li className={styles.emptyCopy}>
            <p>{PUZZLE_COPY.empty}</p>
            <p>{PUZZLE_COPY.emptyKeys}</p>
          </li>
        ) : (
          answerItems
        )}
      </ol>
      <ul aria-label={PUZZLE_COPY.bankLabel} className={`${styles.bank} ${preview?.overBank ? styles.over : ''}`}>
        {bank.map((id) => (
          <li key={id} className={styles.bankItem}>
            {renderBlock(id, 'bank', 0)}
          </li>
        ))}
      </ul>
      {drag &&
        createPortal(
          <div
            data-ghost=""
            aria-hidden="true"
            className={`${styles.blk} ${styles.ghost}`}
            style={
              {
                width: drag.ghost.width,
                transform: `translate3d(${drag.ghost.x}px, ${drag.ghost.y}px, 0) rotate(-1.2deg)`,
                '--indent': answer.includes(drag.id) ? indentOf(drag.id) : 0,
              } as CSSProperties
            }
          >
            <PseudoText text={textOf(drag.id)} />
          </div>,
          document.body,
        )}
      <div aria-live="assertive" className="visually-hidden">
        {message}
      </div>
    </div>
  );
}
