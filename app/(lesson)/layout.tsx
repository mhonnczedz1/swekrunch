import type { ReactNode } from 'react';

// The lesson player is a full screen with no app nav, so it sits outside the (learn) group.
export default function LessonLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
