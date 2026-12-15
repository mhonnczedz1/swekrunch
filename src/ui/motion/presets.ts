import { motion } from './tokens';

export type MotionName =
  | 'sheet-enter'
  | 'sheet-exit'
  | 'dialog-enter'
  | 'dialog-exit'
  | 'pop-enter'
  | 'pop-exit'
  | 'rise'
  | 'land'
  | 'fade-in'
  | 'fade-out'
  | 'restore';

export type MotionPreset = {
  keyframes: Keyframe[];
  /** Opacity only, same direction. Played at `quick`. */
  reduced: Keyframe[];
  duration: keyof typeof motion.duration;
  easing: keyof typeof motion.easing;
  /** Exit presets hold their last frame. */
  exit: boolean;
  /** Keyframes carry their own easing, so the effect easing is `linear`. */
  segmented?: boolean;
};

const fade = (from: number, to: number): Keyframe[] => [{ opacity: from }, { opacity: to }];
const DIALOG: Keyframe = { transform: 'translateY(12px) scale(.98)', opacity: 0 };
const POP: Keyframe = { transform: 'scale(.92)', opacity: 0 };
const REST: Keyframe = { transform: 'none', opacity: 1 };

export const motionPresets: Record<MotionName, MotionPreset> = {
  'sheet-enter': {
    keyframes: [{ transform: 'translateY(100%)' }, { transform: 'none' }],
    reduced: fade(0, 1),
    duration: 'base',
    easing: 'out',
    exit: false,
  },
  'sheet-exit': {
    keyframes: [{ transform: 'none' }, { transform: 'translateY(100%)' }],
    reduced: fade(1, 0),
    duration: 'quick',
    easing: 'in',
    exit: true,
  },
  'dialog-enter': { keyframes: [DIALOG, REST], reduced: fade(0, 1), duration: 'base', easing: 'out', exit: false },
  'dialog-exit': { keyframes: [REST, DIALOG], reduced: fade(1, 0), duration: 'quick', easing: 'in', exit: true },
  'pop-enter': { keyframes: [POP, REST], reduced: fade(0, 1), duration: 'base', easing: 'out', exit: false },
  'pop-exit': { keyframes: [REST, POP], reduced: fade(1, 0), duration: 'quick', easing: 'in', exit: true },
  rise: {
    keyframes: [
      { transform: 'translateY(16px)', opacity: 0 },
      { transform: 'translateY(0px)', opacity: 1 },
    ],
    reduced: fade(0, 1),
    duration: 'slow',
    easing: 'spring',
    exit: false,
  },
  // A fall on the `in` curve, a small squash at the impact, then the spring settles it.
  land: {
    keyframes: [
      { offset: 0, transform: 'translateY(-24px) scale(1, 1)', opacity: 0, easing: motion.easing.in },
      { offset: 0.12, opacity: 1, easing: 'linear' },
      { offset: 0.55, transform: 'translateY(0px) scale(1.04, .92)', opacity: 1, easing: motion.easing.spring },
      { offset: 1, transform: 'translateY(0px) scale(1, 1)', opacity: 1 },
    ],
    reduced: fade(0, 1),
    duration: 'base',
    easing: 'spring',
    exit: false,
    segmented: true,
  },
  'fade-in': { keyframes: fade(0, 1), reduced: fade(0, 1), duration: 'quick', easing: 'out', exit: false },
  'fade-out': { keyframes: fade(1, 0), reduced: fade(1, 0), duration: 'quick', easing: 'in', exit: true },
  // A color cross-fade between two copies of a building (a review restoring a faded one).
  restore: { keyframes: fade(0, 1), reduced: fade(0, 1), duration: 'slow', easing: 'out', exit: false },
};
