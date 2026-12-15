// Nav facts and the shared nav items. Pure: no DOM, no React, no store runtime.

export interface DailyFact {
  questions: number;
  done: { right: number; of: number } | null;
}
export interface NavFacts {
  /** Due lesson IDs, in path order. */
  reviewDue: { lessons: readonly string[] } | null;
  cheatSheet: { count: number; latest: string | null } | null;
  streak: number | null;
  daily: DailyFact | null;
  username: string | null;
}
export const EMPTY_FACTS: NavFacts = {
  reviewDue: null,
  cheatSheet: null,
  streak: null,
  daily: null,
  username: null,
};

/** `hint` is hidden words that follow the count (or the label when there is no count). */
export interface NavItem {
  href: string;
  label: string;
  count?: number;
  hint?: string;
}

function counted(href: string, label: string, count: number | undefined, hint: string): NavItem {
  return count !== undefined && count > 0 ? { href, label, count, hint } : { href, label };
}

export function mainNavItems(facts: NavFacts): NavItem[] {
  const due = facts.reviewDue?.lessons.length;
  const saved = facts.cheatSheet?.count;
  return [
    { href: '/', label: 'Path' },
    { href: '/courses', label: 'Courses' },
    counted('/review', 'Review', due, 'due'),
    { href: '/daily', label: 'Daily quiz' },
    { href: '/test-yourself', label: 'Test yourself' },
    { href: '/mock', label: 'Mock' },
    { href: '/progress', label: 'Progress' },
    counted('/cheat-sheet', 'Cheat sheet', saved, 'saved'),
    { href: '/faq', label: 'FAQ' },
    { href: '/stories', label: 'Stories' },
    { href: '/settings', label: 'Settings' },
  ];
}

export function accountItem(facts: NavFacts): NavItem {
  return facts.username
    ? { href: '/account', label: facts.username, hint: 'account' }
    : { href: '/account', label: 'Sign in to sync' };
}

export function tabItems(facts: NavFacts): NavItem[] {
  return [
    { href: '/', label: 'Path' },
    { href: '/courses', label: 'Courses' },
    counted('/review', 'Review', facts.reviewDue?.lessons.length, 'due'),
    { href: '/mock', label: 'Mock' },
  ];
}

export const MORE_ITEMS: readonly NavItem[] = [
  { href: '/test-yourself', label: 'Test yourself' },
  { href: '/progress', label: 'Progress' },
  { href: '/faq', label: 'FAQ' },
  { href: '/cheat-sheet', label: 'Cheat sheet' },
  { href: '/stories', label: 'Stories' },
  { href: '/settings', label: 'Settings' },
  { href: '/account', label: 'Account' },
];

export function isCurrent(href: string, pathname: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

export function moreIsCurrent(pathname: string): boolean {
  return MORE_ITEMS.some((i) => isCurrent(i.href, pathname));
}
