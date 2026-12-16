'use client';

import { useState } from 'react';
import type { ReactElement } from 'react';
import type { ContentApi } from '@/content/types';
import type { NavFacts } from '@/features/nav';
import type { ViewResult } from '@/store';
import type { PathModel } from './model';
import { PathHome } from './path-home';
import type { NextReviewLookup } from './popover/content';
import { PathPopover } from './popover/lesson-popover';
import { usePathPopover } from './popover/use-path-popover';
import type { StepsLookup } from './steps';

export interface PathScreenProps {
  model: PathModel;
  lessons: ViewResult<'lessons'>;
  content: Pick<ContentApi, 'getLesson' | 'catalog'>;
  /** Needs a stable identity: create it once at module scope. */
  steps: StepsLookup;
  nextReview: NextReviewLookup;
  today: string;
  /** Used from Task 11. */
  facts: NavFacts;
  /** Task 11: the phone header logo is the page h1. */
  heading?: boolean;
  /** The lab's spy. */
  onSelectLesson?: (lessonId: string) => void;
}

/** The path home with its building popovers. */
export function PathHomeScreen({ model, lessons, content, steps, nextReview, today, onSelectLesson }: PathScreenProps): ReactElement {
  const { open, select, close } = usePathPopover();
  // The last opened lesson keeps the popover mounted next to its building while it closes.
  const [slot, setSlot] = useState<string | null>(null);
  if (open && open.lessonId !== slot) setSlot(open.lessonId);
  return (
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
  );
}
