import { motionPresets } from './presets';
import type { MotionName } from './presets';
import { motion } from './tokens';
import { prefersReducedMotion } from './use-reduced-motion';

/**
 * Plays a preset on an element and returns the Animation. `reduced` defaults to the user's preference.
 * `origin` sets `transform-origin` first (for the pop presets).
 */
export function playMotion(
  el: Element,
  name: MotionName,
  opts: { reduced?: boolean; origin?: string; delay?: number } = {},
): Animation {
  const p = motionPresets[name];
  const reduced = opts.reduced ?? prefersReducedMotion();
  if (opts.origin && 'style' in el) (el as HTMLElement).style.transformOrigin = opts.origin;
  const anim = el.animate(reduced ? p.reduced : p.keyframes, {
    duration: reduced ? motion.duration.quick : motion.duration[p.duration],
    easing: reduced ? motion.easing[p.exit ? 'in' : 'out'] : p.segmented ? 'linear' : motion.easing[p.easing],
    delay: opts.delay ?? 0,
    fill: p.exit ? 'forwards' : 'backwards',
  });
  // Cancelling (on reverse, replace, or unmount) rejects `finished`. Nobody awaits it here, so swallow it.
  anim?.finished?.catch(() => {});
  return anim;
}
