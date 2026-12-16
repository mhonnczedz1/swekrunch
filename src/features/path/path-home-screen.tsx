'use client';

import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import type { ContentApi } from '@/content';
import type { NavFacts } from '@/features/nav';
import type { ViewResult } from '@/store';
import type { PathModel } from './model';
import { PathHome } from './path-home';
import type { NextReviewLookup } from './popover/content';
import { PathPopover } from './popover/lesson-popover';
import { usePathPopover } from './popover/use-path-popover';
import { PathResumeBar } from './screen/path-resume-bar';
import { PhoneHeader } from './screen/phone-header';
import styles from './screen/screen.module.css';
import { resumeTarget } from './screen/resume';
import { TodayPanel } from './screen/today-panel';
import type { StepsLookup } from './steps';

export interface PathScreenProps {
  model: PathModel;
  lessons: ViewResult<'lessons'>;
  content: Pick<ContentApi, 'getLesson' | 'catalog'>;
  /** Needs a stable identity: create it once at module scope. */
  steps: StepsLookup;
  nextReview: NextReviewLookup;
  today: string;
  /** The phone header reads the streak and daily from it. */
  facts: NavFacts;
  /** The phone header's logo is the page h1. */
  heading?: boolean;
  /** The lab's spy. */
  onSelectLesson?: (lessonId: string) => void;
}

/** The path home with its building popovers. */
export function PathHomeScreen({
  model,
  lessons,
  content,
  steps,
  nextReview,
  today,
  facts,
  heading,
  onSelectLesson,
}: PathScreenProps): ReactElement {
  const { open, select, close } = usePathPopover();
  // The last opened lesson keeps the popover mounted next to its building while it closes.
  const [slot, setSlot] = useState<string | null>(null);
  if (open && open.lessonId !== slot) setSlot(open.lessonId);
  const target = useMemo(() => resumeTarget(model, lessons.upNext), [model, lessons.upNext]);
  const lastStepId = target ? (lessons.lessons[target.lessonId]?.lastStepId ?? null) : null;
  return (
    <>
      <PhoneHeader streak={facts.streak} daily={facts.daily} heading={heading} />
      <div className={styles.layout}>
        <div className={styles.pathCol}>
          <PathHome
            model={model}
            openLessonId={open?.lessonId ?? null}
            popoverLessonId={slot}
            onSelectLesson={(id, anchor) => {
              select(id, anchor);
              onSelectLesson?.(id);
            }}
            popover={
              <PathPopover
                open={open}
                model={model}
                lessons={lessons}
                content={content}
                steps={steps}
                nextReview={nextReview}
                today={today}
                onClose={close}
              />
            }
          />
        </div>
        <TodayPanel
          model={model}
          target={target}
          lessons={lessons}
          facts={facts}
          steps={steps}
          pathTitle={content.catalog.path.title}
        />
      </div>
      <PathResumeBar target={target} lastStepId={lastStepId} steps={steps} />
    </>
  );
}
