import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { playMotion } from './play-motion';
import { motionPresets } from './presets';
import type { MotionName } from './presets';
import { motion } from './tokens';

const uiDir = join(import.meta.dirname, '..');
const css = readFileSync(join(uiDir, 'tokens', 'motion.css'), 'utf8');
const cssVar = (name: string) => css.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]?.trim();
const names = Object.keys(motionPresets) as MotionName[];

describe('motion.css', () => {
  it('matches the TypeScript tokens', () => {
    for (const [k, ms] of Object.entries(motion.duration)) expect(cssVar(`--dur-${k}`)).toBe(`${ms}ms`);
    for (const [k, v] of Object.entries(motion.easing)) expect(cssVar(`--ease-${k}`)).toBe(v);
  });
});

describe('presets', () => {
  const props = (kfs: Keyframe[]) =>
    new Set(kfs.flatMap((k) => Object.keys(k)).filter((p) => !['offset', 'easing', 'composite'].includes(p)));

  it('animate only transform and opacity, and reduced lists only opacity', () => {
    for (const n of names) {
      const p = motionPresets[n];
      for (const prop of props(p.keyframes)) expect(['transform', 'opacity'], `${n}: ${prop}`).toContain(prop);
      expect([...props(p.reduced)], n).toEqual(['opacity']);
    }
  });

  it('includes the approved restore preset (opacity only, slow, out)', () => {
    const r = motionPresets.restore;
    expect([r.duration, r.easing]).toEqual(['slow', 'out']);
    expect([...props(r.keyframes)]).toEqual(['opacity']);
  });
});

describe('playMotion', () => {
  function fake() {
    const calls: { keyframes: Keyframe[]; options: KeyframeAnimationOptions }[] = [];
    const el = {
      animate(keyframes: Keyframe[], options: KeyframeAnimationOptions) {
        calls.push({ keyframes, options });
        return {} as Animation;
      },
    } as unknown as Element;
    return { el, calls };
  }

  it('uses the preset duration and easing tokens', () => {
    for (const n of names) {
      const p = motionPresets[n];
      const { el, calls } = fake();
      playMotion(el, n, { reduced: false });
      expect(calls[0]!.options.duration, n).toBe(motion.duration[p.duration]);
      expect(calls[0]!.options.easing, n).toBe(p.segmented ? 'linear' : motion.easing[p.easing]);
      expect(calls[0]!.keyframes, n).toBe(p.keyframes);
    }
  });

  it('plays the reduced keyframes at quick when reduced', () => {
    for (const n of names) {
      const { el, calls } = fake();
      playMotion(el, n, { reduced: true });
      expect(calls[0]!.keyframes, n).toBe(motionPresets[n].reduced);
      expect(calls[0]!.options.duration, n).toBe(motion.duration.quick);
    }
  });
});

describe('no literal timings', () => {
  function files(dir: string): string[] {
    return readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) return files(p);
      return /\.(css|tsx?)$/.test(f) && !/\.test\.tsx?$/.test(f) ? [p] : [];
    });
  }

  it('only motion.css sets a transition or animation time', () => {
    const bad: string[] = [];
    for (const file of files(uiDir)) {
      if (file.endsWith(join('tokens', 'motion.css'))) continue;
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (/(transition|animation)[^;\n]*\b\d*\.?\d+m?s\b/.test(line)) bad.push(`${file}:${i + 1}`);
        });
    }
    expect(bad).toEqual([]);
  });
});
