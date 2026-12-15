import { playMotion } from './play-motion';
import type { MotionName } from './presets';

/**
 * Enter and exit animation for one element that is shown and hidden (a sheet panel, a popover).
 * It never holds more than one running Animation: closing during an enter, or opening during an exit,
 * reverses the running one from where it is.
 */
export type Presence = { anim: Animation | null; mode: 'enter' | 'exit'; onClosed: () => void };

export function createPresence(): Presence {
  return { anim: null, mode: 'enter', onClosed: () => {} };
}

function running(a: Animation | null): a is Animation {
  return !!a && (a.playState === 'running' || (a.playState as string) === 'pending');
}

/** True while the running Animation is carrying the element toward hidden. */
export function isClosing(s: Presence): boolean {
  return running(s.anim) && (s.mode === 'exit') === s.anim.playbackRate > 0;
}

function play(s: Presence, el: Element, name: MotionName, mode: 'enter' | 'exit', origin?: string) {
  s.anim?.cancel();
  s.mode = mode;
  const a = playMotion(el, name, { origin });
  s.anim = a;
  a.onfinish = () => {
    const closing = (s.mode === 'exit') === a.playbackRate > 0;
    a.cancel();
    if (s.anim === a) s.anim = null;
    if (closing) s.onClosed();
  };
}

/** The element was just shown: play the enter preset. */
export function presenceEnter(s: Presence, el: Element, name: MotionName, origin?: string) {
  play(s, el, name, 'enter', origin);
}

/** Opening was asked for while hiding. Returns true when it reversed the closing Animation. */
export function presenceReopen(s: Presence): boolean {
  if (!running(s.anim) || !isClosing(s)) return false;
  s.anim.reverse();
  return true;
}

/** Closing was asked for. Reverses a running enter, or plays the exit. `onClosed` runs once it is hidden. */
export function presenceClose(s: Presence, el: Element, exit: MotionName, onClosed: () => void, origin?: string) {
  s.onClosed = onClosed;
  if (isClosing(s)) return;
  if (running(s.anim)) {
    s.anim.reverse();
    return;
  }
  if (typeof el.animate !== 'function') {
    onClosed();
    return;
  }
  play(s, el, exit, 'exit', origin);
}

export function presenceCancel(s: Presence) {
  s.anim?.cancel();
  s.anim = null;
}
