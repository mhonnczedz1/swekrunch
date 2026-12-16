'use client';
import { SwekPose } from '@/features/swek';

export { FinishScene } from './finish-scene';

/** Swek on a built block when the answer was right, on an empty lot when not. Decorative. */
export function FeedbackArt(props: { tone: 'ok' | 'bad' }) {
  return <SwekPose outcome={props.tone === 'ok' ? 'right' : 'wrong'} />;
}
