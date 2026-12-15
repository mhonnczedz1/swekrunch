'use client';
import { useEffect, useMemo, useState } from 'react';
import type { RuleEntry } from '@/content/types';
import { useView } from '@/store/hooks';
import { joinSaved } from './join';
import type { SavedRuleEntry } from './join';

export type CheatSheetSummary = { count: number; latest: SavedRuleEntry | null };

/** The latest saved rule is the one saved most recently, among the rules content still has. */
export function summarize(entries: readonly SavedRuleEntry[]): CheatSheetSummary {
  let latest: SavedRuleEntry | null = null;
  for (const e of entries) if (!latest || e.savedAt >= latest.savedAt) latest = e;
  return { count: entries.length, latest };
}

/**
 * For Path home's nav count and side panel card. `loadRules` is `content.loadRules` (the route binds it
 * once `@/content` lands). Undefined until both the view and the rule index have loaded.
 */
export function useCheatSheetSummary(loadRules: () => Promise<RuleEntry[]>): CheatSheetSummary | undefined {
  const view = useView('cheatSheet');
  const [rules, setRules] = useState<RuleEntry[] | null>(null);
  useEffect(() => {
    let alive = true;
    loadRules().then(
      (r) => alive && setRules(r),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [loadRules]);
  return useMemo(() => (view && rules ? summarize(joinSaved(view, rules)) : undefined), [view, rules]);
}
