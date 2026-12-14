import { z } from 'zod';
import {
  CommonQuestionSchema,
  ConceptSchema,
  FigureRefSchema,
  HintsSchema,
  IdSchema,
  InlineSchema,
  MdSchema,
  OptionSchema,
  SourceSchema,
  TextSchema,
  checkChoice,
} from './common.ts';
import { FIGURE_KEY } from '../markdown.ts';

export const STEP_KINDS = [
  'hook',
  'explain',
  'see',
  'check',
  'build',
  'example',
  'probe',
  'rule',
  'workshop',
] as const;

export const STORY_THEMES = [
  'conflict',
  'failure',
  'leading-without-authority',
  'ambiguity',
  'impact',
  'learning-fast',
  'why-software-engineering',
] as const;

// ---------------------------------------------------------------------------
// Puzzle
// ---------------------------------------------------------------------------

export const PuzzleBlockSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+$/, 'must be lowercase letters and digits'),
  text: TextSchema,
  indent: z.number().int().min(0).max(6).default(0),
  distractor: InlineSchema.optional(),
});
export type PuzzleBlock = z.infer<typeof PuzzleBlockSchema>;

export const PuzzleRuleSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.enum(['first', 'last']), block: z.string(), why: InlineSchema }),
  z.strictObject({ type: z.enum(['before', 'adjacent']), a: z.string(), b: z.string(), why: InlineSchema }),
  z.strictObject({ type: z.literal('indent'), block: z.string(), parent: z.string(), why: InlineSchema }),
]);
export type PuzzleRule = z.infer<typeof PuzzleRuleSchema>;

export const PuzzleSchema = z.strictObject({
  prompt: InlineSchema,
  blocks: z.array(PuzzleBlockSchema).min(2),
  rules: z.array(PuzzleRuleSchema).min(1),
  answer: z.array(z.string()),
  hints: HintsSchema,
});
export type Puzzle = z.infer<typeof PuzzleSchema>;

// ---------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------

const PairSchema = z.strictObject({ left: InlineSchema, right: InlineSchema });

/** Fails a match question when a left or right side is used twice. Issues point at the repeat. */
function checkUniquePairs(ctx: z.core.ParsePayload<unknown>) {
  const { pairs } = ctx.value as { pairs: { left: string; right: string }[] };
  for (const side of ['left', 'right'] as const) {
    const seen = new Set<string>();
    pairs.forEach((pair, i) => {
      const text = pair[side];
      if (seen.has(text)) {
        ctx.issues.push({
          code: 'custom',
          input: text,
          path: ['pairs', i, side],
          message: `the ${side} side "${text}" is used twice`,
        });
      }
      seen.add(text);
    });
  }
}

/**
 * The three question formats, discriminated on `format` (`choice` when absent).
 * `common` carries the fields every format shares, plus whatever the caller adds (id, kind, ...).
 */
function questionVariants<S extends z.ZodRawShape>(common: S) {
  return z.discriminatedUnion('format', [
    z
      .strictObject({
        ...common,
        format: z.literal('choice').default('choice'),
        options: z.array(OptionSchema).min(3).max(6),
        answer: z.string(),
      })
      .check(checkChoice),
    z.strictObject({ ...common, format: z.literal('truefalse'), answer: z.boolean(), why: InlineSchema }),
    z
      .strictObject({
        ...common,
        format: z.literal('match'),
        pairs: z.array(PairSchema).min(3).max(6),
        why: InlineSchema,
      })
      .check(checkUniquePairs),
  ]);
}

const DifficultySchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

const questionCommon = {
  question: InlineSchema,
  body: MdSchema.optional(),
  figure: FigureRefSchema.optional(),
};

export const QuestionSchema = questionVariants(questionCommon);
export type Question = z.infer<typeof QuestionSchema>;
export type QuestionFormat = Question['format'];

export const PoolQuestionSchema = questionVariants({
  ...questionCommon,
  id: IdSchema,
  concept: IdSchema,
  difficulty: DifficultySchema,
});
export type PoolQuestion = z.infer<typeof PoolQuestionSchema>;

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------

const FigureKeySchema = z
  .string()
  .regex(FIGURE_KEY, 'must be a figure key: letters, digits, hyphens, and underscores, starting with a letter or digit');
const FiguresSchema = z.record(FigureKeySchema, FigureRefSchema);

export const HookStepSchema = z.strictObject({
  id: IdSchema,
  kind: z.literal('hook'),
  title: TextSchema,
  body: MdSchema,
  figure: FigureRefSchema,
  figures: FiguresSchema.optional(),
});
export type HookStep = z.infer<typeof HookStepSchema>;

export const ExplainStepSchema = z.strictObject({
  ...HookStepSchema.shape,
  kind: z.literal('explain'),
});
export type ExplainStep = z.infer<typeof ExplainStepSchema>;

export const SeeStepSchema = z.strictObject({
  id: IdSchema,
  kind: z.literal('see'),
  title: TextSchema,
  body: MdSchema,
  figure: FigureRefSchema,
  frames: z
    .array(z.strictObject({ note: InlineSchema, props: z.record(z.string(), z.unknown()) }))
    .min(1),
});
export type SeeStep = z.infer<typeof SeeStepSchema>;

/** A check is a question (any format) plus step fields. Its `again` variant is a plain question. */
export const CheckStepSchema = questionVariants({
  id: IdSchema,
  kind: z.literal('check'),
  question: InlineSchema,
  body: MdSchema,
  figure: FigureRefSchema,
  again: QuestionSchema,
  hints: HintsSchema,
  concept: IdSchema,
  difficulty: DifficultySchema,
});
export type CheckStep = z.infer<typeof CheckStepSchema>;

export const BuildStepSchema = z.strictObject({
  id: IdSchema,
  kind: z.literal('build'),
  body: MdSchema,
  figure: FigureRefSchema.optional(),
  puzzle: PuzzleSchema,
});
export type BuildStep = z.infer<typeof BuildStepSchema>;

export const ExampleStepSchema = z.strictObject({
  id: IdSchema,
  kind: z.literal('example'),
  title: TextSchema,
  body: MdSchema,
  figure: FigureRefSchema,
  figures: FiguresSchema.optional(),
  pseudo: TextSchema,
});
export type ExampleStep = z.infer<typeof ExampleStepSchema>;

export const ProbeStepSchema = z.strictObject({
  id: IdSchema,
  kind: z.literal('probe'),
  question: InlineSchema,
  body: MdSchema,
  figure: FigureRefSchema,
  answer: MdSchema,
  answerFigure: FigureRefSchema.optional(),
  points: z.array(InlineSchema).min(1),
});
export type ProbeStep = z.infer<typeof ProbeStepSchema>;

export const RuleStepSchema = z.strictObject({
  id: IdSchema,
  kind: z.literal('rule'),
  text: InlineSchema,
  body: MdSchema.optional(),
  figure: FigureRefSchema.optional(),
  figures: FiguresSchema.optional(),
  spot: z.boolean().default(false),
});
export type RuleStep = z.infer<typeof RuleStepSchema>;

export const WorkshopStepSchema = z
  .strictObject({
    id: IdSchema,
    kind: z.literal('workshop'),
    title: TextSchema,
    body: MdSchema,
    figure: FigureRefSchema.optional(),
    tool: z.enum(['mock', 'stories', 'research']),
    ref: TextSchema.optional(),
  })
  .check((ctx) => {
    const { tool, ref } = ctx.value;
    const fail = (message: string) =>
      ctx.issues.push({ code: 'custom', input: ref, path: ['ref'], message });
    if (tool === 'mock' && ref === undefined) {
      fail('a mock workshop needs `ref`, the mock ID');
    } else if (tool === 'stories') {
      if (ref === undefined || !(STORY_THEMES as readonly string[]).includes(ref)) {
        fail(`a stories workshop needs \`ref\` to be one of ${STORY_THEMES.join(', ')}`);
      }
    } else if (tool === 'research' && ref !== undefined) {
      fail('a research workshop takes no `ref`');
    }
  });
export type WorkshopStep = z.infer<typeof WorkshopStepSchema>;

export const StepSchema = z.discriminatedUnion('kind', [
  HookStepSchema,
  ExplainStepSchema,
  SeeStepSchema,
  CheckStepSchema,
  BuildStepSchema,
  ExampleStepSchema,
  ProbeStepSchema,
  RuleStepSchema,
  WorkshopStepSchema,
]);
export type Step = z.infer<typeof StepSchema>;
export type StepKind = Step['kind'];

// Fails to compile when STEP_KINDS and the step union drift apart, in either direction.
type KindsMatch<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const stepKindsMatch: KindsMatch<(typeof STEP_KINDS)[number], StepKind> = true;
void stepKindsMatch;

// ---------------------------------------------------------------------------
// Lesson
// ---------------------------------------------------------------------------

export const LessonSchema = z.strictObject({
  id: IdSchema,
  title: TextSchema,
  summary: TextSchema.optional(),
  sources: z.array(SourceSchema).min(1),
  concepts: z.array(ConceptSchema).min(1),
  steps: z.array(StepSchema).min(1),
  pool: z.array(PoolQuestionSchema).default([]),
  questions: z.array(CommonQuestionSchema).default([]),
  review: z.array(IdSchema).optional(),
});
export type Lesson = z.infer<typeof LessonSchema>;
