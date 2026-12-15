import type { ExerciseNote, Fill, Verdict } from './types';

export interface PickOption {
  id: string;
  text: string;
  why: string;
  correct: boolean;
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Known, new string IDs in the order given, cut to `max`. Never throws. */
export function restorePicks(options: readonly { id: string }[], raw: unknown, max: number): string[] {
  if (!isRecord(raw) || !Array.isArray(raw.options)) return [];
  const known = new Set(options.map((option) => option.id));
  const out: string[] = [];
  for (const id of raw.options as unknown[]) {
    if (out.length >= max) break;
    if (typeof id === 'string' && known.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

export function needOf(ex: { options: readonly PickOption[]; max: number }): number {
  return Math.min(ex.options.filter((option) => option.correct).length, ex.max);
}

export function pickFill(picked: number, min: number): Fill {
  if (picked === 0) return 'empty';
  return picked < min ? 'partial' : 'complete';
}

export function pickVerdict(ex: { options: readonly PickOption[]; max: number }, picked: readonly string[]): {
  verdict: Verdict;
  hits: number;
} {
  const byId = new Map(ex.options.map((option) => [option.id, option]));
  const chosen = [...new Set(picked)].map((id) => byId.get(id)).filter((option): option is PickOption => option !== undefined);
  const hits = chosen.filter((option) => option.correct).length;
  const anyWrong = chosen.some((option) => !option.correct);
  const verdict: Verdict = hits === 0 ? 'wrong' : !anyWrong && hits === needOf(ex) ? 'right' : 'partly';
  return { verdict, hits };
}

/** Notes for picked options (in picked order, `noteFor` decides each), then missed right options in file order. */
export function pickNotes<O extends PickOption>(
  options: readonly O[],
  picked: readonly string[],
  noteFor: (option: O) => ExerciseNote,
): ExerciseNote[] {
  const byId = new Map(options.map((option) => [option.id, option] as const));
  const notes: ExerciseNote[] = [];
  for (const id of picked) {
    const option = byId.get(id);
    if (option) notes.push(noteFor(option));
  }
  for (const option of options) {
    if (option.correct && !picked.includes(option.id)) {
      notes.push({ ref: option.id, ok: false, label: option.text, why: option.why });
    }
  }
  return notes;
}
