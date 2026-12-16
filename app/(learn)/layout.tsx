import type { ReactNode } from 'react';
import { AppFrame } from '@/shell/app-frame';

// The app nav wraps every screen except the lesson player, which is a full screen (see app/(lesson)).
export default function LearnLayout({ children }: { children: ReactNode }) {
  return <AppFrame>{children}</AppFrame>;
}
