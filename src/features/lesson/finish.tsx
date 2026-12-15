'use client';
import { useEffect, useRef } from 'react';
import { ButtonLink, Kicker } from '@/ui';
import { LESSON_COPY, rulesSaved, unitBuilt } from './copy';
import styles from './finish.module.css';
import type { PlayerUnit } from './player';
import playerStyles from './player.module.css';
import { FinishScene } from './seams';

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
          <div className={playerStyles.kick}>
            <Kicker>{practice ? copy.practiceDone : copy.built}</Kicker>
          </div>
          <h1 ref={h1} tabIndex={-1} className={playerStyles.h1}>
            {title}
          </h1>
          <div className={styles.scene}>
            <FinishScene courseId={courseId} unitId={unit.id} lessonId={lessonId} />
          </div>
          <p>{practice ? copy.practiceNote : copy.floorUp}</p>
          <p className={styles.line}>
            {props.rulesSaved > 0 ? rulesSaved(props.rulesSaved) : ''}
            {unitBuilt(unit.title, built, total)}
          </p>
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
