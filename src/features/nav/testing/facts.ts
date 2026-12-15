// Fixtures for nav facts. Never imported by app code.
import { EMPTY_FACTS, type NavFacts } from '../facts';

export const FULL_FACTS: NavFacts = {
  reviewDue: { lessons: ['arr-1', 'arr-2', 'bo-1', 'bo-2', 'hm-1', 'hm-2', 'hm-3'] },
  cheatSheet: { count: 12, latest: 'More than about 3/4 full? Grow the table.' },
  streak: 12,
  daily: { questions: 7, done: null },
  username: 'mhonn',
};
export const MVP_FACTS: NavFacts = { ...EMPTY_FACTS, cheatSheet: { count: 0, latest: null } };
export const LONG_FACTS: NavFacts = {
  reviewDue: { lessons: Array.from({ length: 999 }, (_, i) => `l${i}`) },
  cheatSheet: { count: 999, latest: 'R'.repeat(140) },
  streak: 999,
  daily: { questions: 999, done: null },
  username: 'u'.repeat(32),
};
