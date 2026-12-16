import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { StoreBoot } from '@/store/store-boot';
import { SwRegister } from '@/shell/sw-register';
import { THEME_BOOT_SCRIPT } from '@/shell/theme-boot';
import '@/ui/tokens/theme.css';
import '@/ui/tokens/scale.css';
import '@/ui/tokens/motion.css';
import '@/ui/base.css';
import { fontClassNames } from '@/ui/fonts';

export const metadata: Metadata = {
  title: { default: 'SWEKrunch', template: '%s · SWEKrunch' },
  // Lets the update test tell builds apart. Empty in normal builds.
  icons: { apple: '/icons/icon-192.png' },
  other: { 'build-id': process.env.NEXT_PUBLIC_BUILD_ID ?? 'dev' },
};

// viewportFit 'cover' makes env(safe-area-inset-*) non-zero on iPhone. No themeColor here: src/shell/theme.ts manages it.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The boot script sets data-theme on <html> before React hydrates, so the attribute differs from the server HTML.
    <html lang="en" className={fontClassNames} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <StoreBoot />
        <SwRegister />
        {children}
      </body>
    </html>
  );
}
