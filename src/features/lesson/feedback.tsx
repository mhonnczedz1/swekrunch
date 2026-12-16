'use client';
import type { ComponentProps } from 'react';
import { FeedbackDialog } from '@/ui';
import { FeedbackArt } from './seams';

/** FeedbackDialog with Swek's pose in its art slot. Review and the quizzes reuse it. */
export function FeedbackSheet(props: Omit<ComponentProps<typeof FeedbackDialog>, 'art'>) {
  return <FeedbackDialog {...props} art={<FeedbackArt tone={props.tone} />} />;
}
