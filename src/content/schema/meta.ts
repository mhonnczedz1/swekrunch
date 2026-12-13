import { z } from 'zod';
import { IdSchema, InlineSchema, MdSchema } from './common.ts';

export const FaqEntrySchema = z.strictObject({ id: IdSchema, q: InlineSchema, a: MdSchema });
export type FaqEntry = z.infer<typeof FaqEntrySchema>;

export const FaqSchema = z.array(FaqEntrySchema);
export type Faq = z.infer<typeof FaqSchema>;

export const LEDGER_KINDS = [
  'course',
  'unit',
  'lesson',
  'step',
  'question',
  'rule',
  'mock',
  'mock-step',
  'faq',
] as const;
export type LedgerKind = (typeof LEDGER_KINDS)[number];

/** Step kinds that live inside a parent, so their key is `<kind>:<parentId>#<id>`. */
const NESTED_KINDS: readonly string[] = ['step', 'mock-step'];

/** `${kind}:${id}`, or `${kind}:${parentId}#${id}` for step and mock-step. */
export const LedgerKeySchema = z.string().check((ctx) => {
  const match = /^([a-z-]+):([^#]+)(?:#(.+))?$/.exec(ctx.value);
  const kind = match?.[1];
  const parent = match?.[2];
  const child = match?.[3];
  const message = (text: string): void => {
    ctx.issues.push({ code: 'custom', input: ctx.value, message: text });
  };
  if (kind === undefined || parent === undefined) {
    return message(`"${ctx.value}" must look like <kind>:<id>, with a kind from ${LEDGER_KINDS.join(', ')}`);
  }
  if (!(LEDGER_KINDS as readonly string[]).includes(kind)) {
    return message(`unknown ledger kind "${kind}" (expected one of ${LEDGER_KINDS.join(', ')})`);
  }
  const nested = NESTED_KINDS.includes(kind);
  if (nested && child === undefined) {
    return message(`"${kind}" keys must look like ${kind}:<parentId>#<id>`);
  }
  if (!nested && child !== undefined) {
    return message(`"${kind}" keys must look like ${kind}:<id>, with no #`);
  }
  for (const part of [parent, child]) {
    if (part !== undefined && !IdSchema.safeParse(part).success) {
      return message(`"${part}" is not a valid ID`);
    }
  }
});
export type LedgerKey = z.infer<typeof LedgerKeySchema>;

export const RetiredSchema = z.strictObject({
  // A bare `retired:` in YAML reads as null, which means no entries.
  retired: z
    .preprocess(
      (value) => value ?? [],
      z.array(z.strictObject({ id: LedgerKeySchema, reason: InlineSchema })),
    )
    .default([]),
});
export type Retired = z.infer<typeof RetiredSchema>;
