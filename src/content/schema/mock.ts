import { z } from 'zod';
import {
  HintsSchema,
  IdSchema,
  InlineSchema,
  MdSchema,
  OptionSchema,
  SourceSchema,
  TextSchema,
  checkChoice,
  checkUniqueOptionIds,
} from './common.ts';
import { PuzzleSchema } from './lesson.ts';

const PickOptionSchema = z.strictObject({ ...OptionSchema.shape, correct: z.boolean() });

const TargetSchema = z.strictObject({
  label: InlineSchema,
  unit: TextSchema,
  min: z.number(),
  max: z.number(),
  why: InlineSchema,
});
export type Target = z.infer<typeof TargetSchema>;

const TargetOptionSchema = z.strictObject({ ...PickOptionSchema.shape, target: TargetSchema });

/** The checks `pick` and `targets` share: a correct option, a sane min and max, and enough correct options for min. */
function checkPickRange(ctx: z.core.ParsePayload<unknown>) {
  const { min, max, options } = ctx.value as { min: number; max: number; options: { correct: boolean }[] };
  const correct = options.filter((option) => option.correct).length;
  if (correct === 0) {
    ctx.issues.push({
      code: 'custom',
      input: options,
      path: ['options'],
      message: 'at least one option must have correct: true',
    });
  }
  const fail = (field: 'min' | 'max', message: string) =>
    ctx.issues.push({ code: 'custom', input: ctx.value, path: [field], message });
  if (min < 1) fail('min', 'min must be at least 1');
  if (max < min) fail('max', `max (${max}) cannot be less than min (${min})`);
  if (max > options.length) fail('max', `max (${max}) cannot be more than the ${options.length} options`);
  if (correct < min) {
    fail('min', `only ${correct} ${correct === 1 ? 'option is' : 'options are'} correct, so min (${min}) can't be met`);
  }
}

/** Fails when a target's min is more than its max, at that option's `target.min`. */
function checkTargetRanges(ctx: z.core.ParsePayload<unknown>) {
  const { options } = ctx.value as { options: { target: Target }[] };
  options.forEach((option, i) => {
    if (option.target.min > option.target.max) {
      ctx.issues.push({
        code: 'custom',
        input: option.target.min,
        path: ['options', i, 'target', 'min'],
        message: `target min (${option.target.min}) is more than max (${option.target.max})`,
      });
    }
  });
}

/** Fails when an ID repeats in `list`, at that entry's `id`. `noun` is "endpoint" or "item". */
function checkUniqueIds(ctx: z.core.ParsePayload<unknown>, list: 'endpoints' | 'items', noun: string) {
  const entries = (ctx.value as Record<string, { id: string }[]>)[list]!;
  const seen = new Set<string>();
  entries.forEach((entry, i) => {
    if (seen.has(entry.id)) {
      ctx.issues.push({
        code: 'custom',
        input: entry.id,
        path: [list, i, 'id'],
        message: `${noun} ID "${entry.id}" is used twice`,
      });
    }
    seen.add(entry.id);
  });
}

const MATH_FIELDS = ['answer', 'tolerance', 'unit', 'working'] as const;

export const MockExerciseSchema = z.discriminatedUnion('type', [
  z
    .strictObject({
      type: z.literal('choice'),
      prompt: InlineSchema,
      options: z.array(OptionSchema).min(2),
      answer: z.string(),
    })
    .check(checkChoice),
  z
    .strictObject({
      type: z.literal('pick'),
      prompt: InlineSchema,
      options: z.array(PickOptionSchema),
      min: z.number().int(),
      max: z.number().int(),
    })
    .check(checkUniqueOptionIds)
    .check(checkPickRange),
  z
    .strictObject({
      type: z.literal('targets'),
      prompt: InlineSchema,
      options: z.array(TargetOptionSchema).min(3),
      min: z.number().int(),
      max: z.number().int(),
    })
    .check(checkUniqueOptionIds)
    .check(checkPickRange)
    .check(checkTargetRanges),
  z
    .strictObject({
      type: z.literal('numeric'),
      prompt: InlineSchema,
      worthIt: z.strictObject({ answer: z.boolean(), why: InlineSchema }),
      answer: z.number().optional(),
      tolerance: z.number().min(0).max(1).optional(),
      unit: TextSchema.optional(),
      working: InlineSchema.optional(),
    })
    .check((ctx) => {
      const exercise = ctx.value;
      const needed = exercise.worthIt.answer;
      for (const field of MATH_FIELDS) {
        const present = exercise[field] !== undefined;
        if (needed && !present) {
          ctx.issues.push({ code: 'custom', input: undefined, path: [field], message: 'required when the math changes the design' });
        } else if (!needed && present) {
          ctx.issues.push({
            code: 'custom',
            input: exercise[field],
            path: [field],
            message: "leave this out when the math doesn't change the design",
          });
        }
      }
      if (needed && exercise.answer === 0) {
        ctx.issues.push({
          code: 'custom',
          input: 0,
          path: ['answer'],
          message: "answer can't be 0, because tolerance is a share of it",
        });
      }
    }),
  z.strictObject({ type: z.literal('order'), puzzle: PuzzleSchema }),
  z
    .strictObject({
      type: z.literal('api'),
      prompt: InlineSchema,
      endpoints: z.array(z.strictObject({ id: IdSchema, puzzle: PuzzleSchema })).min(1).max(6),
    })
    .check((ctx) => checkUniqueIds(ctx, 'endpoints', 'endpoint')),
  z
    .strictObject({
      type: z.literal('deep-dives'),
      prompt: InlineSchema,
      items: z
        .array(
          z
            .strictObject({
              id: IdSchema,
              bottleneck: InlineSchema,
              options: z.array(OptionSchema).min(2),
              answer: z.string(),
            })
            .check(checkChoice),
        )
        .min(1)
        .max(5),
    })
    .check((ctx) => checkUniqueIds(ctx, 'items', 'item')),
]);
export type MockExercise = z.infer<typeof MockExerciseSchema>;

export const MockStepSchema = z.strictObject({
  id: IdSchema,
  title: TextSchema,
  body: MdSchema,
  minutes: z.number().positive(),
  hints: HintsSchema,
  /** What a 1, a 2, and a 3 look like on this step. */
  rubric: z.tuple([InlineSchema, InlineSchema, InlineSchema]),
  exercise: MockExerciseSchema,
});
export type MockStep = z.infer<typeof MockStepSchema>;

export const MockSchema = z
  .strictObject({
    id: IdSchema,
    title: TextSchema,
    /** One line for the mock list. */
    summary: InlineSchema,
    kind: z.enum(['system-design', 'coding', 'incident']),
    problem: MdSchema,
    minutes: z.number().positive().default(45),
    steps: z.array(MockStepSchema).min(1),
    reference: MdSchema.optional(),
    practiceLink: SourceSchema.optional(),
    sources: z.array(SourceSchema).min(1),
  })
  .check((ctx) => {
    const mock = ctx.value;
    if (mock.kind === 'system-design' && mock.reference === undefined) {
      ctx.issues.push({
        code: 'custom',
        input: undefined,
        path: ['reference'],
        message: 'a system design mock needs a reference design',
      });
    }
    const total = mock.steps.reduce((sum, step) => sum + step.minutes, 0);
    if (Math.abs(total - mock.minutes) > 0.001) {
      ctx.issues.push({
        code: 'custom',
        input: mock.minutes,
        path: ['minutes'],
        message: `step minutes add up to ${Number(total.toFixed(3))}, but the mock is ${mock.minutes} minutes`,
      });
    }
  });
export type Mock = z.infer<typeof MockSchema>;
