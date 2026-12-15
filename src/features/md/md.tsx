import { Fragment, type ReactNode } from 'react';
import { parseInline, parseMarkdown } from '@/content/markdown';
import type { MdBlock, MdInline as MdInlineNode } from '@/content/markdown';
import { FigureView } from '@/content/figure-view';
import type { LessonFigures } from '@/content/figures';
import type { FigureRef } from '@/content/schema';
import { Card } from '@/ui';
import styles from './md.module.css';

function inlines(nodes: readonly MdInlineNode[]): ReactNode {
  return nodes.map((n, i) => {
    switch (n.t) {
      case 'text':
        return <Fragment key={i}>{n.v}</Fragment>;
      case 'code':
        return (
          <code key={i} className={styles.code}>
            {n.v}
          </code>
        );
      case 'strong':
        return <strong key={i}>{inlines(n.c)}</strong>;
      case 'em':
        return <em key={i}>{inlines(n.c)}</em>;
      case 'link':
        return (
          <a key={i} className={styles.link} href={n.href} target="_blank" rel="noopener noreferrer">
            {inlines(n.c)}
          </a>
        );
    }
  });
}

type Ctx = {
  figures: LessonFigures;
  figure?: FigureRef;
  extra?: Record<string, FigureRef>;
  frameProps?: Record<string, unknown>;
};

function renderCard(block: Extract<MdBlock, { t: 'card' }>, ctx: Ctx, key: number): ReactNode {
  const isAnalogy = block.tone === 'analogy';
  return (
    <Card key={key} tone={isAnalogy ? 'analogy' : 'default'} className={styles.card}>
      {block.title ? <h3 className={styles.cardTitle}>{block.title}</h3> : null}
      {block.blocks.map((b, i) => renderBlock(b, ctx, i))}
    </Card>
  );
}

function renderBlock(block: MdBlock, ctx: Ctx, key: number): ReactNode {
  switch (block.t) {
    case 'p':
      return (
        <p key={key} className={styles.p}>
          {inlines(block.c)}
        </p>
      );
    case 'h': {
      const Tag = block.level === 2 ? 'h2' : 'h3';
      return (
        <Tag key={key} className={block.level === 2 ? styles.h2 : styles.h3}>
          {inlines(block.c)}
        </Tag>
      );
    }
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag key={key} className={styles.list}>
          {block.items.map((item, i) => (
            <li key={i}>{inlines(item)}</li>
          ))}
        </Tag>
      );
    }
    case 'card':
      return renderCard(block, ctx, key);
    case 'figure': {
      if (block.key === null) {
        return ctx.figure ? (
          <FigureView key={key} figures={ctx.figures} figure={ctx.figure} frameProps={ctx.frameProps} />
        ) : null;
      }
      const ref = ctx.extra && Object.hasOwn(ctx.extra, block.key) ? ctx.extra[block.key] : undefined;
      return ref ? <FigureView key={key} figures={ctx.figures} figure={ref} /> : null;
    }
  }
}

/** Renders a lesson body. Two or more cards in a row sit in one two-column group. */
export function MdBody({
  source,
  figures,
  figure,
  extra,
  frameProps,
}: {
  source: string;
  figures: LessonFigures;
  figure?: FigureRef;
  extra?: Record<string, FigureRef>;
  frameProps?: Record<string, unknown>;
}) {
  const ctx: Ctx = { figures, figure, extra, frameProps };
  const { blocks } = parseMarkdown(source);
  const out: ReactNode[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i]!;
    if (block.t === 'card') {
      let j = i;
      while (blocks[j + 1]?.t === 'card') j++;
      if (j > i) {
        const group = blocks.slice(i, j + 1) as Extract<MdBlock, { t: 'card' }>[];
        out.push(
          <div key={i} className={styles.pair}>
            {group.map((c, k) => renderCard(c, ctx, k))}
          </div>,
        );
        i = j;
        continue;
      }
    }
    out.push(renderBlock(block, ctx, i));
  }
  return <div className={styles.body}>{out}</div>;
}

/** Renders inline markup only (bold, italic, code, links), with no wrapper block. */
export function MdInline({ source }: { source: string }) {
  return <>{inlines(parseInline(source).inline)}</>;
}

/** True when the source has a `[[figure]]` line, so the step doesn't place the main figure itself. */
export function hasFigureLine(source: string): boolean {
  return parseMarkdown(source).blocks.some((b) => b.t === 'figure' && b.key === null);
}
