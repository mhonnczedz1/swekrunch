export type TabKeyModifiers = { altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean };

/**
 * The tab index a key moves to, or null when the key is not a tab key. Arrows wrap.
 * Any held modifier gives null (Alt+Arrow and Meta+Arrow are browser Back and Forward).
 * In `rtl` the arrows swap: ArrowRight goes to the previous tab.
 */
export function nextTabIndex(
  key: string,
  index: number,
  count: number,
  dir: 'ltr' | 'rtl' = 'ltr',
  mods: TabKeyModifiers = {},
): number | null {
  if (mods.altKey || mods.ctrlKey || mods.metaKey || mods.shiftKey) return null;
  const step = dir === 'rtl' ? -1 : 1;
  switch (key) {
    case 'ArrowRight':
      return (index + step + count) % count;
    case 'ArrowLeft':
      return (index - step + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}
