import { defineView } from './define';

export interface SavedRule {
  ruleId: string;
  lesson: string;
  savedAt: number;
}
export interface CheatSheetView {
  rules: SavedRule[]; // one per ruleId, from its first heuristic.saved by (at, id), in that order
  latest: SavedRule | null; // the most recent first save
}

export const cheatSheetView = defineView({
  name: 'cheatSheet',
  compute(events, ctx): CheatSheetView {
    const known = new Set(ctx.catalog.lessons.map((l) => l.lesson));
    const seen = new Set<string>();
    const rules: SavedRule[] = [];
    for (const e of events) {
      if (e.type !== 'heuristic.saved') continue;
      const { lesson, ruleId } = e.payload;
      if (!known.has(lesson) || seen.has(ruleId)) continue; // events are in (at, id) order, so the first save wins
      seen.add(ruleId);
      rules.push({ ruleId, lesson, savedAt: e.at });
    }
    return { rules, latest: rules.at(-1) ?? null };
  },
});
