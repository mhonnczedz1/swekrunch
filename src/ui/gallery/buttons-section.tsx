'use client';

import { useState } from 'react';
import { Button } from '../button/button';
import type { ButtonSize, ButtonVariant } from '../button/button';
import { Choice } from '../choice/choice';
import { Kicker } from '../kicker/kicker';

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'quiet'];
const SIZES: ButtonSize[] = ['md', 'lg'];
const row = { display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBlock: 12 } as const;

export function ButtonsSection() {
  const [clicks, setClicks] = useState(0);
  const [toggled, setToggled] = useState(false);

  return (
    <div>
      <div data-grid data-clicks={clicks} style={row}>
        {VARIANTS.flatMap((variant) =>
          SIZES.flatMap((size) => [
            <Button key={`${variant}-${size}`} variant={variant} size={size} onClick={() => setClicks((n) => n + 1)}>
              {variant} {size}
            </Button>,
            <Button key={`${variant}-${size}-off`} variant={variant} size={size} disabled>
              {variant} {size} off
            </Button>,
          ]),
        )}
      </div>
      <div data-narrow style={{ width: 200, ...row }}>
        <Button variant="secondary">A very long secondary button label that must wrap</Button>
      </div>
      <p style={row}>
        <Kicker tone="accent">Accent kicker</Kicker>
        <Kicker tone="muted">Muted kicker</Kicker>
      </p>
      <div style={{ display: 'grid', gap: 10 }}>
        <Choice selected={false}>Idle choice</Choice>
        <Choice selected data-choice="selected">
          Selected choice
        </Choice>
        <Choice selected={false} result="right" data-choice="right">
          Right choice
        </Choice>
        <Choice selected result="wrong" data-choice="wrong">
          Wrong choice (selected)
        </Choice>
        <Choice selected={toggled} data-choice="toggle" onClick={() => setToggled((t) => !t)}>
          Toggle choice
        </Choice>
      </div>
    </div>
  );
}
