'use client';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { content } from '@/content';
import { EMPTY_FACTS } from '@/features/nav';
import { localDay } from '@/store/day';
import { useView } from '@/store/hooks';
import { noNextReview } from './popover/content';
import { PathHomeScreen } from './path-home-screen';
import { contentSteps } from './steps';
import { usePathModel } from './use-path-model';

// Built once: the popover's step lookup needs a stable identity.
const steps = contentSteps(content);

/** The real path home. Renders nothing until the store answers, so lots never flash before buildings. */
export function PathHomeRoute(): ReactElement | null {
  const model = usePathModel();
  const lessons = useView('lessons');
  const [today] = useState(() => localDay(Date.now()));
  if (!model || !lessons) return null;
  return (
    <PathHomeScreen
      model={model}
      lessons={lessons}
      content={content}
      steps={steps}
      nextReview={noNextReview}
      today={today}
      facts={EMPTY_FACTS}
    />
  );
}
