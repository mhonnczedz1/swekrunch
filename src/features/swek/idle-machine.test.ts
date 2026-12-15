import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/features/path';
import { IDLE_TIMING, idleInit, idleReduce, nextWake } from './idle-machine';
import type { IdleEvent, IdleInput, IdleState } from './idle-machine';

const H: Vec3 = [2, 1, 2];
const A: Vec3 = [0, 1, 3];
const B: Vec3 = [1, 1, 2];
const input: IdleInput = { homeLessonId: 'l3', home: H, targets: [A, B], tops: [H, A, B] };
const r = (s: IdleState, e: IdleEvent, now: number, random = () => 0.6) => idleReduce(s, e, now, random);
const deepFreeze = <T>(o: T): T => {
  if (o && typeof o === 'object') {
    Object.freeze(o);
    Object.values(o).forEach(deepFreeze);
  }
  return o;
};

describe('idleInit', () => {
  it('places at home and wakes after one period', () => {
    const { state, effects } = idleInit(input, 0);
    expect(effects).toEqual([{ type: 'place', at: H }]);
    expect(nextWake(state)).toBe(3400);
    expect(IDLE_TIMING.periodMs).toBe(3400);
  });
  it('never wakes with nowhere to hop', () => {
    expect(nextWake(idleInit({ ...input, targets: [] }, 0).state)).toBeNull();
    expect(nextWake(idleInit({ ...input, targets: [H] }, 0).state)).toBeNull();
  });
  it('a null home places nothing and never wakes', () => {
    const step = idleInit({ homeLessonId: null, home: null, targets: [], tops: [] }, 0);
    expect(step.effects).toEqual([]);
    expect(nextWake(step.state)).toBeNull();
  });
  it('paused at init places at home and never hops', () => {
    const { state, effects } = idleInit(input, 0, ['reduced']);
    expect(effects).toEqual([{ type: 'place', at: H }]);
    expect(nextWake(state)).toBeNull();
    for (const t of [3400, 10000, 50000]) expect(r(state, { type: 'tick' }, t).effects).toEqual([]);
  });
});

describe('one full cycle', () => {
  it('hops out, rests, hops home, and stands again', () => {
    let s = idleInit(input, 0).state;
    expect(r(s, { type: 'tick' }, 3399).effects).toEqual([]);
    let step = r(s, { type: 'tick' }, 3400);
    expect(step.effects).toEqual([{ type: 'hop', to: B, height: 0.9 }]);
    expect(step.state.phase).toBe('out');
    s = step.state;
    s = r(s, { type: 'arrived', outcome: 'done' }, 3920).state;
    expect(s.phase).toBe('resting');
    expect(nextWake(s)).toBe(4570);
    expect(r(s, { type: 'tick' }, 4569).effects).toEqual([]);
    step = r(s, { type: 'tick' }, 4570);
    expect(step.effects).toEqual([{ type: 'hop', to: H, height: 0.9 }]);
    expect(step.state.phase).toBe('back');
    s = r(step.state, { type: 'arrived', outcome: 'done' }, 5090).state;
    expect(s.phase).toBe('standing');
    expect(nextWake(s)).toBe(8490);
  });
  it('random near 1 picks the last target', () => {
    const s = idleInit(input, 0).state;
    expect(r(s, { type: 'tick' }, 3400, () => 0.9999).effects[0]).toMatchObject({ to: B });
    expect(r(s, { type: 'tick' }, 3400, () => 0).effects[0]).toMatchObject({ to: A });
  });
  it('raises the hop over a taller building between', () => {
    const tall: Vec3 = [1, 1, 5];
    const s = idleInit({ ...input, targets: [A], tops: [H, A, tall] }, 0).state;
    const e = r(s, { type: 'tick' }, 3400).effects[0];
    expect(e).toMatchObject({ type: 'hop', to: A });
    expect((e as { height: number }).height).toBeGreaterThan(1.4);
  });
});

describe('quiet', () => {
  const standing = (): IdleState => ({ ...idleInit(input, 0).state, nextHopAt: 61200 });
  it('pauses on quiet instead of hopping', () => {
    const step = r(standing(), { type: 'tick' }, 61200);
    expect(step.effects).toEqual([]);
    expect(step.state.paused).toContain('quiet');
    expect(nextWake(step.state)).toBeNull();
  });
  it('an interaction keeps him hopping', () => {
    const s = r(standing(), { type: 'interact' }, 2000).state;
    expect(r(s, { type: 'tick' }, 61200).effects[0]).toMatchObject({ type: 'hop' });
  });
  it('interacting while quiet wakes him a period later', () => {
    const s = r(standing(), { type: 'tick' }, 61200).state;
    expect(nextWake(r(s, { type: 'interact' }, 70000).state)).toBe(73400);
  });
});

describe('pauses', () => {
  it('hidden while out places at home; a late arrival changes nothing; resume re-arms', () => {
    let s = r(idleInit(input, 0).state, { type: 'tick' }, 3400).state;
    let step = r(s, { type: 'pause', reason: 'hidden' }, 4000);
    expect(step.effects).toEqual([{ type: 'place', at: H }]);
    expect(step.state.phase).toBe('standing');
    expect(nextWake(step.state)).toBeNull();
    s = step.state;
    step = r(s, { type: 'arrived', outcome: 'interrupted' }, 4100);
    expect(step.state).toEqual(s);
    expect(step.effects).toEqual([]);
    expect(nextWake(r(s, { type: 'resume', reason: 'hidden' }, 9000).state)).toBe(12400);
  });
  it('stays paused until every reason is resumed', () => {
    let s = r(idleInit(input, 0).state, { type: 'pause', reason: 'hidden' }, 100).state;
    s = r(s, { type: 'pause', reason: 'offscreen' }, 200).state;
    s = r(s, { type: 'pause', reason: 'offscreen' }, 200).state;
    expect(s.paused).toEqual(['hidden', 'offscreen']);
    s = r(s, { type: 'resume', reason: 'hidden' }, 300).state;
    expect(nextWake(s)).toBeNull();
    expect(nextWake(r(s, { type: 'resume', reason: 'offscreen' }, 400).state)).toBe(3800);
  });
});

describe('retarget', () => {
  const moved: IdleInput = { ...input, homeLessonId: 'l4', home: [3, 1, 2] };
  it('a new home lesson hops there when standing', () => {
    const step = r(idleInit(input, 0).state, { type: 'retarget', input: moved }, 1000);
    expect(step.effects).toEqual([{ type: 'hop', to: [3, 1, 2], height: 0.9 }]);
    expect(step.state.phase).toBe('back');
  });
  it('a new home lesson places there when paused', () => {
    const s = idleInit(input, 0, ['hidden']).state;
    const step = r(s, { type: 'retarget', input: moved }, 1000);
    expect(step.effects).toEqual([{ type: 'place', at: [3, 1, 2] }]);
    expect(step.state.phase).toBe('standing');
  });
  it('a null home gives no effects and no wake', () => {
    const step = r(idleInit(input, 0).state, { type: 'retarget', input: { homeLessonId: null, home: null, targets: [], tops: [] } }, 1000);
    expect(step.effects).toEqual([]);
    expect(nextWake(step.state)).toBeNull();
  });
  it('the same lesson with a moved home places, with no hop, in any phase', () => {
    const shifted: IdleInput = { ...input, home: [2, 1, 3] };
    let s = idleInit(input, 0).state;
    const phases: IdleState[] = [s];
    s = r(s, { type: 'tick' }, 3400).state;
    phases.push(s);
    s = r(s, { type: 'arrived', outcome: 'done' }, 3920).state;
    phases.push(s);
    s = r(r(s, { type: 'tick' }, 4570).state, { type: 'arrived', outcome: 'interrupted' }, 4600).state;
    phases.push(s);
    for (const p of phases) {
      const step = r(p, { type: 'retarget', input: shifted }, 5000);
      expect(step.effects).toEqual([{ type: 'place', at: [2, 1, 3] }]);
      expect(step.state.phase).toBe('standing');
    }
  });
  it('resting on a building that is no longer a target heads home', () => {
    let s = r(idleInit(input, 0).state, { type: 'tick' }, 3400).state;
    s = r(s, { type: 'arrived', outcome: 'done' }, 3920).state;
    const step = r(s, { type: 'retarget', input: { ...input, targets: [A] } }, 4000);
    expect(step.effects).toEqual([{ type: 'hop', to: H, height: 0.9 }]);
    expect(step.state.phase).toBe('back');
  });
  it('new targets while standing with none arm the wake', () => {
    const s = idleInit({ ...input, targets: [] }, 0).state;
    expect(nextWake(r(s, { type: 'retarget', input }, 500).state)).toBe(3900);
  });
});

describe('immutability', () => {
  it('a deep-frozen state does not throw', () => {
    const s = deepFreeze(idleInit(input, 0).state);
    const events: IdleEvent[] = [
      { type: 'tick' },
      { type: 'interact' },
      { type: 'pause', reason: 'hidden' },
      { type: 'resume', reason: 'hidden' },
      { type: 'arrived', outcome: 'done' },
      { type: 'retarget', input: { ...input, homeLessonId: 'x', home: [9, 1, 9] } },
    ];
    for (const e of events) expect(() => r(s, e, 3400)).not.toThrow();
  });
});

describe('edge cases', () => {
  const out = () => r(idleInit(input, 0).state, { type: 'tick' }, 3400).state; // heading to B
  const resting = () => r(out(), { type: 'arrived', outcome: 'done' }, 3920).state;
  const back = () => r(resting(), { type: 'tick' }, 4570).state;

  it('an interrupted arrival leaves the state unchanged while out or back', () => {
    for (const s of [out(), back()]) {
      const step = r(s, { type: 'arrived', outcome: 'interrupted' }, 5000);
      expect(step.state).toEqual(s);
      expect(step.effects).toEqual([]);
    }
  });
  it('nextWake is null while out or back', () => {
    expect(nextWake(out())).toBeNull();
    expect(nextWake(back())).toBeNull();
  });
  it('retargeting while out to targets that exclude where he is heading hops home', () => {
    const s = out();
    expect(s.at).toEqual(B);
    const step = r(s, { type: 'retarget', input: { ...input, targets: [A] } }, 4000);
    expect(step.effects).toEqual([{ type: 'hop', to: H, height: 0.9 }]);
    expect(step.state.phase).toBe('back');
  });
  it('retargeting while out to targets that still include him changes nothing', () => {
    const step = r(out(), { type: 'retarget', input: { ...input, targets: [B] } }, 4000);
    expect(step.effects).toEqual([]);
    expect(step.state.phase).toBe('out');
  });
  it('targets vanishing while standing leaves no wake', () => {
    const s = idleInit(input, 0).state;
    const step = r(s, { type: 'retarget', input: { ...input, targets: [] } }, 1000);
    expect(step.effects).toEqual([]);
    expect(nextWake(step.state)).toBeNull();
  });
  it('a standing retarget with a moved home keeps the scheduled hop', () => {
    const s = idleInit(input, 0).state;
    const step = r(s, { type: 'retarget', input: { ...input, home: [2, 1, 3] } }, 1000);
    expect(step.state.phase).toBe('standing');
    expect(nextWake(step.state)).toBe(3400);
  });
  it('arriving home after targets vanished leaves no wake', () => {
    const s = r(out(), { type: 'retarget', input: { ...input, targets: [] } }, 4000).state;
    expect(s.phase).toBe('back');
    const done = r(s, { type: 'arrived', outcome: 'done' }, 4520).state;
    expect(done.phase).toBe('standing');
    expect(nextWake(done)).toBeNull();
  });
  it('a stray resume on an unpaused state changes nothing', () => {
    const s = idleInit(input, 0).state;
    const step = r(s, { type: 'resume', reason: 'hidden' }, 9000);
    expect(step.state).toEqual(s);
    expect(nextWake(step.state)).toBe(3400);
  });
  it('resume with no targets leaves no wake', () => {
    const s = idleInit({ ...input, targets: [] }, 0, ['hidden']).state;
    expect(nextWake(r(s, { type: 'resume', reason: 'hidden' }, 500).state)).toBeNull();
  });
  it('a tick while paused does nothing, even from a non-init state', () => {
    let s = r(idleInit(input, 0).state, { type: 'tick' }, 3400).state;
    s = r(s, { type: 'pause', reason: 'hidden' }, 4000).state;
    for (const t of [4570, 8000, 90000]) {
      const step = r(s, { type: 'tick' }, t);
      expect(step.effects).toEqual([]);
      expect(step.state).toEqual(s);
    }
  });
  it('random() of exactly 1 is clamped to the last target', () => {
    const s = idleInit(input, 0).state;
    expect(r(s, { type: 'tick' }, 3400, () => 1).effects[0]).toMatchObject({ to: B });
  });
  it('quiet is measured from the init time', () => {
    const s: IdleState = { ...idleInit(input, 5000).state, nextHopAt: 64000 };
    expect(r(s, { type: 'tick' }, 64999).effects[0]).toMatchObject({ type: 'hop' });
    const step = r(s, { type: 'tick' }, 65000);
    expect(step.effects).toEqual([]);
    expect(step.state.paused).toContain('quiet');
  });
  it('quiet triggers at exactly the boundary and not a tick before', () => {
    const s: IdleState = { ...idleInit(input, 0).state, nextHopAt: 59000 };
    expect(r(s, { type: 'tick' }, 59999).effects[0]).toMatchObject({ type: 'hop' });
    expect(r(s, { type: 'tick' }, 60000).state.paused).toEqual(['quiet']);
  });
});
