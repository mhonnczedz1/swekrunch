import { z } from 'zod';
import { IdSchema, TextSchema } from './common.ts';

export const PathSchema = z.strictObject({
  id: IdSchema,
  title: TextSchema,
  courses: z.array(IdSchema).min(1),
});
export type Path = z.infer<typeof PathSchema>;

export const CourseSchema = z.strictObject({
  id: IdSchema,
  title: TextSchema,
  summary: TextSchema,
  district: z.literal('city').default('city'),
  units: z.array(IdSchema).min(1),
});
export type Course = z.infer<typeof CourseSchema>;

export const UnitSchema = z.strictObject({
  id: IdSchema,
  title: TextSchema,
  summary: TextSchema.optional(),
  lessons: z.array(IdSchema).min(1),
  diagnostic: z
    .strictObject({
      questions: z.number().int().positive(),
      pass: z.number().int().positive(),
    })
    .check((ctx) => {
      if (ctx.value.pass > ctx.value.questions) {
        ctx.issues.push({
          code: 'custom',
          input: ctx.value.pass,
          path: ['pass'],
          message: `pass (${ctx.value.pass}) cannot be more than questions (${ctx.value.questions})`,
        });
      }
    })
    .default({ questions: 10, pass: 9 }),
});
export type Unit = z.infer<typeof UnitSchema>;
