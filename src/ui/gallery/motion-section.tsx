'use client';

import { useRef } from 'react';
import { Button } from '../button/button';
import { playMotion } from '../motion/play-motion';
import { motionPresets } from '../motion/presets';
import type { MotionName } from '../motion/presets';
import { motion } from '../motion/tokens';
import { prefersReducedMotion } from '../motion/use-reduced-motion';

const DURATIONS = Object.keys(motion.duration) as (keyof typeof motion.duration)[];
const EASINGS = Object.keys(motion.easing) as (keyof typeof motion.easing)[];
const PRESETS = Object.keys(motionPresets) as MotionName[];
const chip = {
  width: 56,
  height: 28,
  background: 'var(--soft)',
  border: '1.5px solid var(--line)',
  borderRadius: 'var(--radius)',
} as const;

function TokenDemo({ token, duration, easing }: { token: string; duration: number; easing: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const replay = () => {
    const reduced = prefersReducedMotion();
    ref.current?.animate(
      reduced ? [{ opacity: 0.2 }, { opacity: 1 }] : [{ transform: 'translateX(0)' }, { transform: 'translateX(48px)' }],
      { duration: reduced ? motion.duration.quick : duration, easing: reduced ? motion.easing.out : easing },
    );
  };
  return (
    <div data-token={token} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 44 }}>
      <code style={{ width: 96 }}>{token}</code>
      <div ref={ref} style={chip} />
      <Button variant="secondary" onClick={replay} aria-label={`Replay ${token}`} style={{ marginInlineStart: 56 }}>
        Replay
      </Button>
    </div>
  );
}

function PresetDemo({ name }: { name: MotionName }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div data-preset={name} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 44 }}>
      <code style={{ width: 120 }}>{name}</code>
      <div ref={ref} style={chip} />
      <Button
        variant="secondary"
        aria-label={`Replay ${name}`}
        onClick={() => {
          if (ref.current) playMotion(ref.current, name);
        }}
      >
        Replay
      </Button>
    </div>
  );
}

export function MotionSection() {
  return (
    <div>
      <h3>Tokens</h3>
      {DURATIONS.map((k) => (
        <TokenDemo key={k} token={`dur-${k}`} duration={motion.duration[k]} easing={motion.easing.out} />
      ))}
      {EASINGS.map((k) => (
        <TokenDemo key={k} token={`ease-${k}`} duration={motion.duration.slow} easing={motion.easing[k]} />
      ))}
      <h3>Presets</h3>
      {PRESETS.map((n) => (
        <PresetDemo key={n} name={n} />
      ))}
    </div>
  );
}
