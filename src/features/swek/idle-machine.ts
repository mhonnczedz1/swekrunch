// Swek's idle hops as a pure reducer: events and the time in, a new state and effects out. No DOM, no engine.
import type { Vec3 } from '@/features/path';
import type { MoveOutcome } from './stage';
import { hopHeightOver } from './spot';

export const IDLE_TIMING = { periodMs: 3400, restMs: 650, quietMs: 60000 } as const;

export type PauseReason = 'hidden' | 'offscreen' | 'quiet' | 'reduced';

/** A `SwekSpot` fits this. */
export interface IdleInput {
  homeLessonId: string | null;
  home: Vec3 | null;
  targets: readonly Vec3[];
  tops: readonly Vec3[];
}

export type IdlePhase = 'standing' | 'out' | 'resting' | 'back';

export interface IdleState {
  input: IdleInput;
  phase: IdlePhase;
  /** Where Swek stands, or is heading. */
  at: Vec3 | null;
  paused: readonly PauseReason[];
  lastInteraction: number;
  nextHopAt: number | null;
  restUntil: number | null;
}

export type IdleEvent =
  | { type: 'tick' }
  | { type: 'arrived'; outcome: MoveOutcome }
  | { type: 'interact' }
  | { type: 'pause'; reason: PauseReason }
  | { type: 'resume'; reason: Exclude<PauseReason, 'quiet'> }
  | { type: 'retarget'; input: IdleInput };

export type IdleEffect = { type: 'place'; at: Vec3 } | { type: 'hop'; to: Vec3; height: number };

export interface IdleStep {
  state: IdleState;
  effects: IdleEffect[];
}

const same = (a: Vec3 | null, b: Vec3 | null) =>
  a === b || (a !== null && b !== null && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]);

/** The targets Swek may hop to: home is never one. */
const hopTargets = (input: IdleInput) => input.targets.filter((t) => !same(t, input.home));

const hasTarget = (input: IdleInput) => input.home !== null && hopTargets(input).length > 0;

export function idleInit(input: IdleInput, now: number, paused: readonly PauseReason[] = []): IdleStep {
  const state: IdleState = {
    input,
    phase: 'standing',
    at: input.home,
    paused: [...new Set(paused)],
    lastInteraction: now,
    nextHopAt: paused.length === 0 && hasTarget(input) ? now + IDLE_TIMING.periodMs : null,
    restUntil: null,
  };
  return { state, effects: input.home ? [{ type: 'place', at: input.home }] : [] };
}

export function nextWake(state: IdleState): number | null {
  if (state.paused.length > 0) return null;
  if (state.phase === 'standing') return state.nextHopAt;
  if (state.phase === 'resting') return state.restUntil;
  return null;
}

function hopTo(state: IdleState, to: Vec3, phase: 'out' | 'back'): IdleStep {
  const from = state.at ?? to;
  return {
    state: { ...state, phase, at: to, nextHopAt: null, restUntil: null },
    effects: [{ type: 'hop', to, height: hopHeightOver(from, to, state.input.tops) }],
  };
}

function placeHome(state: IdleState, home: Vec3, nextHopAt: number | null): IdleStep {
  return {
    state: { ...state, phase: 'standing', at: home, nextHopAt, restUntil: null },
    effects: [{ type: 'place', at: home }],
  };
}

const none = (state: IdleState): IdleStep => ({ state, effects: [] });

function retarget(state: IdleState, input: IdleInput, now: number): IdleStep {
  const next: IdleState = { ...state, input };
  const { home } = input;
  if (!home) return { state: { ...next, phase: 'standing', at: null, nextHopAt: null, restUntil: null }, effects: [] };
  const paused = state.paused.length > 0;
  const rearm = !paused && hasTarget(input) ? now + IDLE_TIMING.periodMs : null;

  const hadHome = state.input.home !== null && state.at !== null;
  if (!hadHome || state.input.homeLessonId !== input.homeLessonId) {
    if (paused || !hadHome) return placeHome(next, home, rearm);
    return hopTo(next, home, 'back');
  }
  if (!same(state.input.home, home)) {
    return placeHome(next, home, state.phase === 'standing' && state.nextHopAt !== null ? state.nextHopAt : rearm);
  }
  if ((state.phase === 'out' || state.phase === 'resting') && !input.targets.some((t) => same(t, state.at))) {
    return hopTo(next, home, 'back');
  }
  if (state.phase === 'standing') {
    if (!hasTarget(input)) return none({ ...next, nextHopAt: null });
    if (state.nextHopAt === null && !paused) return none({ ...next, nextHopAt: rearm });
  }
  return none(next);
}

function unpause(state: IdleState, paused: readonly PauseReason[], now: number): IdleStep {
  const nextHopAt =
    paused.length === 0 && state.phase === 'standing' && hasTarget(state.input) ? now + IDLE_TIMING.periodMs : state.nextHopAt;
  return none({ ...state, paused, nextHopAt });
}

export function idleReduce(state: IdleState, event: IdleEvent, now: number, random: () => number): IdleStep {
  switch (event.type) {
    case 'tick': {
      if (state.paused.length > 0 || !state.input.home) return none(state);
      if (state.phase === 'resting') {
        if (state.restUntil === null || now < state.restUntil) return none(state);
        return hopTo(state, state.input.home, 'back');
      }
      if (state.phase !== 'standing' || state.nextHopAt === null || now < state.nextHopAt) return none(state);
      if (now - state.lastInteraction >= IDLE_TIMING.quietMs) {
        return none({ ...state, paused: [...state.paused, 'quiet'], nextHopAt: null });
      }
      const targets = hopTargets(state.input);
      if (targets.length === 0) return none({ ...state, nextHopAt: null });
      const to = targets[Math.min(targets.length - 1, Math.floor(random() * targets.length))]!;
      return hopTo(state, to, 'out');
    }
    case 'arrived': {
      if (event.outcome !== 'done') return none(state);
      if (state.phase === 'out') {
        return none({ ...state, phase: 'resting', restUntil: now + IDLE_TIMING.restMs });
      }
      if (state.phase === 'back') {
        return none({
          ...state,
          phase: 'standing',
          restUntil: null,
          nextHopAt: hasTarget(state.input) ? now + IDLE_TIMING.periodMs : null,
        });
      }
      return none(state);
    }
    case 'interact': {
      const base = { ...state, lastInteraction: now };
      if (!state.paused.includes('quiet')) return none(base);
      return unpause(base, state.paused.filter((r) => r !== 'quiet'), now);
    }
    case 'pause': {
      const paused = state.paused.includes(event.reason) ? state.paused : [...state.paused, event.reason];
      const base: IdleState = { ...state, paused, nextHopAt: null };
      if (state.phase === 'standing' || !state.input.home) return none({ ...base, phase: 'standing' });
      return placeHome(base, state.input.home, null);
    }
    case 'resume': {
      if (!state.paused.includes(event.reason)) return none(state);
      return unpause(state, state.paused.filter((r) => r !== event.reason), now);
    }
    case 'retarget':
      return retarget(state, event.input, now);
  }
}
