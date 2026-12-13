import type { ReactNode } from 'react';
import { AppFrame } from '@/shell/app-frame';
import { THEME_BOOT_SCRIPT } from '@/shell/theme-boot';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The boot script sets data-theme on <html> before React hydrates, so the attribute differs from the server HTML.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <AppFrame>{children}</AppFrame>
      </body>
    </html>
  );
}
