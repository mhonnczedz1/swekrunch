// Swek's feedback pose: a built block when right, an empty lot when not. Decorative, so no label.
import type { ReactElement } from 'react';
import { VoxelScene, useDocumentTheme } from '@/engine/react';
import { feedbackScene } from './poses';
import type { FeedbackOutcome } from './poses';
import styles from './swek-pose.module.css';

export interface SwekPoseProps {
  outcome: FeedbackOutcome;
  className?: string;
}

export function SwekPose({ outcome, className }: SwekPoseProps): ReactElement {
  const theme = useDocumentTheme();
  return (
    <VoxelScene
      scene={feedbackScene(outcome)}
      theme={theme}
      className={className ? `${styles.pose} ${className}` : styles.pose}
    />
  );
}
