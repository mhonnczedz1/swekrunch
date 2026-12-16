'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button, Card } from '@/ui';
import { detectEnv, dismissInstallTip, shouldShowInstallTip } from './install-tip';

const noSubscribe = () => () => {};

function canShow(): boolean {
  // The dev gallery's screenshots run in WebKit with an iPhone user agent, so the tip would shift every section.
  if (process.env.NEXT_PUBLIC_SWK_GALLERY === '1') return false;
  return shouldShowInstallTip(detectEnv(navigator as Navigator & { standalone?: boolean }));
}

/** A dismissible card for iOS Safari visitors, with the plain steps to add the app to the Home Screen. */
export function InstallTip() {
  // False on the server and during hydration, then the real answer on the client.
  const eligible = useSyncExternalStore(noSubscribe, canShow, () => false);
  const [closed, setClosed] = useState(false);
  if (!eligible || closed) return null;
  return (
    <Card as="aside" aria-label="Install the app">
      <p>
        <strong>Add SWEKrunch to your Home Screen</strong>
      </p>
      <ol>
        <li>Tap the Share button in Safari.</li>
        <li>Choose Add to Home Screen.</li>
        <li>Tap Add.</li>
      </ol>
      <Button
        variant="quiet"
        onClick={() => {
          dismissInstallTip();
          setClosed(true);
        }}
      >
        Dismiss
      </Button>
    </Card>
  );
}
