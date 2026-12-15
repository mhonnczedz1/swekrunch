const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Every fixed string the cheat sheet shows. */
export const CHEAT_COPY = {
  title: 'Cheat sheet',
  count: (n: number) => `${n} ${plural(n, 'rule', 'rules')} saved`,
  searchLabel: 'Search your rules',
  matchCount: (n: number) => (n === 1 ? '1 rule matches' : `${n} rules match`),
  noMatch: (query: string) => `No rules match "${query}".`,
  empty: 'Rules of thumb you reach in lessons are saved here.',
  emptyLink: (lessonTitle: string) => `Start ${lessonTitle}`,
  spot: 'How to spot it',
  from: (lessonTitle: string) => `From ${lessonTitle}`,
  card: {
    kicker: 'Cheat sheet',
    summary: (n: number, latest: string) => `${n} ${plural(n, 'rule', 'rules')} saved. Latest: "${latest}"`,
  },
} as const;
