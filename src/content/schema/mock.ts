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
    .check((ctx) => {
      const { min, max, options } = ctx.value;
      if (!options.some((option) => option.correct)) {
        ctx.issues.push({
          code: 'custom',
          input: options,
          path: ['options'],
          message: 'at least one option must have correct: true',
        });
      }
      const fail = (field: 'min' | 'max', message: string) =>
        ctx.issues.push({ code: 'custom', input: ctx.value[field], path: [field], message });
      if (min < 1) fail('min', 'min must be at least 1');
      if (max < min) fail('max', `max (${max}) cannot be less than min (${min})`);
      if (max > options.length) fail('max', `max (${max}) cannot be more than the ${options.length} options`);
    }),
  z.strictObject({
    type: z.literal('numeric'),
    prompt: InlineSchema,
    worthIt: z.strictObject({ answer: z.boolean(), why: InlineSchema }),
    answer: z.number(),
    tolerance: z.number().min(0).max(1),
    unit: TextSchema,
  }),
  z.strictObject({ type: z.literal('order'), puzzle: PuzzleSchema }),
]);
export type MockExercise = z.infer<typeof MockExerciseSchema>;

export const MockStepSchema = z.strictObject({
  id: IdSchema,
  title: TextSchema,
  body: MdSchema,
  minutes: z.number().positive(),
  hints: HintsSchema,
  exercise: MockExerciseSchema,
});
export type MockStep = z.infer<typeof MockStepSchema>;

export const MockSchema = z.strictObject({
  id: IdSchema,
  title: TextSchema,
  kind: z.enum(['system-design', 'coding', 'incident']),
  problem: MdSchema,
  minutes: z.number().positive().default(45),
  steps: z.array(MockStepSchema).min(1),
  reference: MdSchema.optional(),
  practiceLink: SourceSchema.optional(),
  sources: z.array(SourceSchema).min(1),
});
export type Mock = z.infer<typeof MockSchema>;
