import { z } from 'zod';

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const NOT_BLANK = /\S/;

/** Kebab-case, at most 64 characters. `all` is reserved for the course-wide diagnostic route. */
export const IdSchema = z
  .string()
  .max(64)
  .regex(KEBAB, 'must be kebab-case: lowercase letters and digits joined by single hyphens')
  .refine((id) => id !== 'all', { error: '"all" is reserved for the course-wide diagnostic route' });
export type Id = z.infer<typeof IdSchema>;

/**
 * Short text that takes inline markup only (the markdown checks live in markdown.ts).
 * The `role` metadata tags the field so the content build can find every inline, body, and figure
 * field by walking a schema, instead of keeping a second list that could drift.
 */
export const InlineSchema = z.string().regex(NOT_BLANK, 'must not be empty').meta({ role: 'inline' });
export type Inline = z.infer<typeof InlineSchema>;

/** Body text that takes block markdown (the markdown checks live in markdown.ts). */
export const MdSchema = z.string().regex(NOT_BLANK, 'must not be empty').meta({ role: 'md' });
export type Md = z.infer<typeof MdSchema>;

/** Plain, non-empty text such as a title or a name. */
export const TextSchema = z.string().regex(NOT_BLANK, 'must not be empty');

export const FigureRefSchema = z
  .strictObject({
    name: TextSchema,
    caption: InlineSchema,
    alt: TextSchema.optional(),
    props: z.record(z.string(), z.unknown()).optional(),
  })
  .meta({ role: 'figure' });
export type FigureRef = z.infer<typeof FigureRefSchema>;

export const OptionSchema = z.strictObject({
  id: z.string().regex(/^[a-z]$/, 'must be one lowercase letter'),
  text: InlineSchema,
  why: InlineSchema,
});
export type Option = z.infer<typeof OptionSchema>;

export const SourceSchema = z.strictObject({
  title: TextSchema,
  url: z
    .url({ protocol: /^https$/ })
    .refine((url) => url.startsWith('https://'), { error: 'must start with lowercase https://' }),
});
export type Source = z.infer<typeof SourceSchema>;

export const ConceptSchema = z.strictObject({ id: IdSchema, title: TextSchema });
export type Concept = z.infer<typeof ConceptSchema>;

export const CommonQuestionSchema = z.strictObject({ q: InlineSchema, a: MdSchema });
export type CommonQuestion = z.infer<typeof CommonQuestionSchema>;

/** Two nudges; the third level of help shows the answer. */
export const HintsSchema = z.tuple([InlineSchema, InlineSchema]);
export type Hints = z.infer<typeof HintsSchema>;

/** Fails when an option ID is used twice. The issue points at the repeated option's `id`. */
export function checkUniqueOptionIds(ctx: z.core.ParsePayload<unknown>) {
  // The caller's schema guarantees the shape, and a schema that fails it never reaches this check.
  const { options } = ctx.value as { options: readonly { id: string }[] };
  const seen = new Set<string>();
  options.forEach((option, i) => {
    if (seen.has(option.id)) {
      ctx.issues.push({
        code: 'custom',
        input: option.id,
        path: ['options', i, 'id'],
        message: `option ID "${option.id}" is used twice`,
      });
    }
    seen.add(option.id);
  });
}

/** Multiple choice: option IDs are unique, and `answer` is one of them (the issue points at `answer`). */
export function checkChoice(ctx: z.core.ParsePayload<unknown>) {
  checkUniqueOptionIds(ctx);
  const { options, answer } = ctx.value as { options: readonly { id: string }[]; answer: string };
  if (!options.some((option) => option.id === answer)) {
    ctx.issues.push({
      code: 'custom',
      input: answer,
      path: ['answer'],
      message: `answer "${answer}" is not one of the option IDs (${options.map((o) => o.id).join(', ')})`,
    });
  }
}
