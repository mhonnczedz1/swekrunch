'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { Catalog, RuleEntry } from '@/content/types';
import type { CheatSheetView } from '@/store/views/cheat-sheet';
import { ButtonLink, Card } from '@/ui';
import { lessonHref } from '../links';
import { MdInline } from '../md/md';
import { inlineText } from '../md/inline-text';
import { highlight, matches, queryTokens } from '../search/search';
import { CHEAT_COPY } from './copy';
import { groupRules, joinSaved } from './join';
import styles from './cheat-sheet-page.module.css';

export function CheatSheetPage({
  catalog,
  rules,
  saved,
  upNext,
}: {
  catalog: Catalog;
  rules: readonly RuleEntry[];
  saved: CheatSheetView;
  upNext: { title: string; href: string } | null;
}) {
  const [query, setQuery] = useState('');
  const entries = joinSaved(saved, rules);
  const groups = groupRules(entries, catalog);
  const lessonTitle = new Map(catalog.lessons.map((l) => [l.id, l.title]));
  const tokens = queryTokens(query);
  const searching = tokens.length > 0;

  const hits = new Set<string>();
  for (const e of entries) if (matches(inlineText(e.text), tokens)) hits.add(e.id);

  let live = '';
  if (searching) live = hits.size === 0 ? CHEAT_COPY.noMatch(query.trim()) : CHEAT_COPY.matchCount(hits.size);

  return (
    <div className={styles.page}>
      <h1 className={styles.h1}>{CHEAT_COPY.title}</h1>
      <p className={styles.count}>{CHEAT_COPY.count(entries.length)}</p>
      {entries.length === 0 ? (
        <Card className={styles.empty}>
          <p>{CHEAT_COPY.empty}</p>
          {upNext && <ButtonLink href={upNext.href}>{CHEAT_COPY.emptyLink(upNext.title)}</ButtonLink>}
        </Card>
      ) : (
        <>
          <div className={styles.search}>
            <label className={styles.label} htmlFor="cheat-search">
              {CHEAT_COPY.searchLabel}
            </label>
            <input
              id="cheat-search"
              type="search"
              className={styles.input}
              value={query}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <p className={styles.live} aria-live="polite">
            {live}
          </p>
          {groups.map(({ course, units }) => {
            const courseHit = units.some((u) => u.rules.some((r) => hits.has(r.id)));
            return (
              <section key={course.id} className={styles.course} data-filtered={courseHit ? undefined : ''}>
                <h2 className={styles.h2}>{course.title}</h2>
                {units.map(({ unit, rules: unitRules }) => (
                  <div key={unit.id} className={styles.unit} data-filtered={unitRules.some((r) => hits.has(r.id)) ? undefined : ''}>
                    <h3 className={styles.h3}>{unit.title}</h3>
                    <ul className={styles.list}>
                      {unitRules.map((r) => {
                        const title = lessonTitle.get(r.lessonId) ?? r.lessonId;
                        return (
                          <li key={r.id} className={styles.rule} data-spot={r.spot ? '' : undefined} data-filtered={hits.has(r.id) ? undefined : ''}>
                            <div className={styles.text}>
                              {searching ? (
                                highlight(inlineText(r.text), tokens).map((p, i) =>
                                  p.hit ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>,
                                )
                              ) : (
                                <MdInline source={r.text} />
                              )}
                            </div>
                            <div className={styles.meta}>
                              {r.spot && <span className={styles.tag}>{CHEAT_COPY.spot}</span>}
                              <Link href={lessonHref({ courseId: r.courseId, unitId: r.unitId, id: r.lessonId })} className={styles.from}>
                                {CHEAT_COPY.from(title)}
                              </Link>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
