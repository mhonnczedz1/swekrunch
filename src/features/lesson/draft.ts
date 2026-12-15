import { z } from 'zod';
import type { HintLevel } from '@/features/hints';
import type { QuestionResponse } from '@/features/questions/types';
import type { RunResults } from './run';

export interface LessonDraft {
  v: 1;
  picks: Record<string, QuestionResponse>; // by step key, chosen before Check
  placed: Record<string, string[]>; // by build step ID
  hints: Record<string, HintLevel>; // by step key
  revealedProbes: string[];
  seeFrames: Record<string, number>;
  seeDone: string[]; // See it steps stepped to the end
  practice: (RunResults & { startedAt: number }) | null;
}

const response = z.union([z.string(), z.boolean(), z.record(z.string(), z.string())]);
const hintsUsed = z.union([z.literal(0), z.literal(1), z.literal(2)]);
const checkResult = z.object({
  correct: z.boolean(),
  response: response.nullable(),
  hintsUsed,
  revealed: z.boolean(),
});
const puzzleResult = z.object({
  solved: z.boolean(),
  attempts: z.number().int().min(0),
  hintsUsed,
  revealed: z.boolean(),
});

const draftSchema = z.object({
  v: z.literal(1),
  picks: z.record(z.string(), response),
  placed: z.record(z.string(), z.array(z.string())),
  hints: z.record(z.string(), z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)])),
  revealedProbes: z.array(z.string()),
  seeFrames: z.record(z.string(), z.number().int().min(0)),
  seeDone: z.array(z.string()),
  practice: z
    .object({
      checks: z.record(z.string(), checkResult),
      agains: z.record(z.string(), checkResult),
      puzzles: z.record(z.string(), puzzleResult),
      probes: z.record(z.string(), z.enum(['missed', 'partly', 'nailed'])),
      startedAt: z.number(),
    })
    .nullable(),
});

export function emptyDraft(): LessonDraft {
  return {
    v: 1,
    picks: {},
    placed: {},
    hints: {},
    revealedProbes: [],
    seeFrames: {},
    seeDone: [],
    practice: null,
  };
}

export function draftKey(lessonId: string): `ext.lesson-draft.${string}` {
  return `ext.lesson-draft.${lessonId}`;
}

/** A damaged or foreign draft never crashes the player: it reads as empty. */
export function parseDraft(text: string | null): LessonDraft {
  if (!text) return emptyDraft();
  try {
    const parsed = draftSchema.safeParse(JSON.parse(text));
    return parsed.success ? (parsed.data as LessonDraft) : emptyDraft();
  } catch {
    return emptyDraft();
  }
}

export function createDraftSaver(deps: {
  setMeta: (key: `ext.${string}`, value: string) => Promise<void>;
  delayMs?: number;
  onError?: (e: unknown) => void;
}): { save(lessonId: string, draft: LessonDraft): void; flush(): Promise<void> } {
  const delay = deps.delayMs ?? 300;
  const pending = new Map<string, LessonDraft>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const write = async (): Promise<void> => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    const batch = [...pending];
    pending.clear();
    await Promise.all(
      batch.map(async ([lessonId, draft]) => {
        try {
          await deps.setMeta(draftKey(lessonId), JSON.stringify(draft));
        } catch (e) {
          deps.onError?.(e);
        }
      }),
    );
  };

  return {
    save(lessonId, draft) {
      pending.set(lessonId, draft);
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => void write(), delay);
    },
    flush: write,
  };
}
