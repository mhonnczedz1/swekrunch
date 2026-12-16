import type { Catalog, RuleEntry } from '@/content/types';
import type { CheatSheetView } from '@/store/views/cheat-sheet';

export type SavedRuleEntry = RuleEntry & { savedAt: number };

/** The saved rules content still has, in place order (the order of `rules`), not save order. */
export function joinSaved(view: CheatSheetView, rules: readonly RuleEntry[]): SavedRuleEntry[] {
  const savedAt = new Map(view.rules.map((r) => [r.ruleId, r.savedAt]));
  const out: SavedRuleEntry[] = [];
  for (const rule of rules) {
    const at = savedAt.get(rule.id);
    if (at !== undefined) out.push({ ...rule, savedAt: at });
  }
  return out;
}

type Titled = { id: string; title: string };
export type RuleGroup = { course: Titled; units: { unit: Titled; rules: SavedRuleEntry[] }[] };

/** Course, then unit, in catalog order. Courses and units with no saved rules are left out. */
export function groupRules(entries: readonly SavedRuleEntry[], catalog: Catalog): RuleGroup[] {
  const byUnit = new Map<string, SavedRuleEntry[]>();
  for (const e of entries) {
    const list = byUnit.get(e.unitId);
    if (list) list.push(e);
    else byUnit.set(e.unitId, [e]);
  }
  const unitsById = new Map(catalog.units.map((u) => [u.id, u]));
  const groups: RuleGroup[] = [];
  for (const course of catalog.courses) {
    const units: RuleGroup['units'] = [];
    for (const unitId of course.units) {
      const unit = unitsById.get(unitId);
      const rules = byUnit.get(unitId);
      if (unit && rules) units.push({ unit: { id: unit.id, title: unit.title }, rules });
    }
    if (units.length > 0) groups.push({ course: { id: course.id, title: course.title }, units });
  }
  return groups;
}
