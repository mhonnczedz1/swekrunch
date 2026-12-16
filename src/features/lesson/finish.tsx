'use client';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { ButtonLink, Kicker, motion } from '@/ui';
import { LESSON_COPY, rulesSaved, unitBuilt } from './copy';
import styles from './finish.module.css';
import type { PlayerUnit } from './player';
import playerStyles from './player.module.css';
import { play } from './lesson-motion';
import { FinishScene } from './seams';

/** Each text part starts as the one before it settles (the spring is near its target well before it ends). */
const PART_GAP = motion.duration.quick;

export function FinishScreen(props: {
  title: string;
  practice: boolean;
  unit: PlayerUnit;
  built: number;
  total: number;
  rulesSaved: number;
  backHref: string;
  courseId: string;
  lessonId: string;
}) {
  const { title, practice, unit, built, total, backHref, courseId, lessonId } = props;
  const copy = LESSON_COPY.finish_;
  const h1 = useRef<HTMLHeadingElement>(null);
  const kicker = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  // The finish sequence, one clock. Each step plays at `at`, then moves it on.
  // TODO(Task 15, island scene and Swek): insert the two earlier steps right here, before the text.
  //   1. the new building's items `riseIn` (slow, spring, the stagger tokens), `at` moves past its arrival;
  //   2. Swek lands (`moveActor` + `land`), `at` moves to the impact.
  // Under reduced motion every part fades, and Swek is placed without a hop. Nothing below needs to change.
  useLayoutEffect(() => {
    let at = 0;
    const next = (el: Element | null, name: 'rise') => {
      play(el, name, { delay: at });
      at += PART_GAP;
    };
    next(kicker.current, 'rise');
    next(h1.current, 'rise');
    next(text.current, 'rise');
  }, []);
  useEffect(() => {
    try {
      window.scrollTo(0, 0);
    } catch {
      // no scrolling in this environment
    }
    h1.current?.focus({ preventScroll: true });
  }, []);
  return (
    <>
      <main className={playerStyles.main}>
        <div className={styles.wrap}>
          <div className={playerStyles.kick} ref={kicker} data-finish-part="kicker">
            <Kicker>{practice ? copy.practiceDone : copy.built}</Kicker>
          </div>
          <h1 ref={h1} tabIndex={-1} data-finish-part="heading" className={playerStyles.h1}>
            {title}
          </h1>
          <div className={styles.scene}>
            <FinishScene courseId={courseId} unitId={unit.id} lessonId={lessonId} />
          </div>
          <div ref={text} data-finish-part="text">
            <p>{practice ? copy.practiceNote : copy.floorUp}</p>
            <p className={styles.line}>
              {props.rulesSaved > 0 ? rulesSaved(props.rulesSaved) : ''}
              {unitBuilt(unit.title, built, total)}
            </p>
          </div>
        </div>
      </main>
      <footer className={styles.footer}>
        <ButtonLink href={backHref} size="lg">
          {copy.toPath}
        </ButtonLink>
      </footer>
    </>
  );
}
