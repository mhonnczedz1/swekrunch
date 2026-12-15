// Runs the idle machine against a stage: effects out, outcomes back in, one timer for the next wake.
import { idleInit, idleReduce, nextWake } from './idle-machine';
import type { IdleEvent, IdleInput, IdleState, PauseReason } from './idle-machine';
import { SWEK_ID } from './stage';
import type { SwekStage } from './stage';

export interface IdleHopper {
  retarget(input: IdleInput): void;
  interact(): void;
  pause(reason: PauseReason): void;
  resume(reason: Exclude<PauseReason, 'quiet'>): void;
  dispose(): void;
  state(): IdleState;
}

export function startIdleHops(
  stage: SwekStage,
  input: IdleInput,
  opts: { hopMs: number; paused?: readonly PauseReason[]; random?: () => number; id?: string },
): IdleHopper {
  const id = opts.id ?? SWEK_ID;
  const random = opts.random ?? Math.random;
  let disposed = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let scheduled: number | null = null;

  const init = idleInit(input, performance.now(), opts.paused);
  let state = init.state;

  const reschedule = () => {
    const wake = nextWake(state);
    if (wake === scheduled) return;
    if (timer !== null) clearTimeout(timer);
    timer = null;
    scheduled = wake;
    if (wake === null) return;
    timer = setTimeout(() => {
      timer = null;
      scheduled = null;
      dispatch({ type: 'tick' });
    }, Math.max(0, wake - performance.now()));
  };

  const run = (effects: ReturnType<typeof idleReduce>['effects']) => {
    for (const effect of effects) {
      if (effect.type === 'place') {
        stage.placeActor(id, effect.at);
        continue;
      }
      const arrive = (outcome: 'done' | 'interrupted') => {
        if (!disposed) dispatch({ type: 'arrived', outcome });
      };
      stage
        .moveActor(id, effect.to, { durationMs: opts.hopMs, height: effect.height, reducedMotion: false })
        .then(arrive, () => arrive('done'));
    }
  };

  function dispatch(event: IdleEvent) {
    if (disposed) return;
    const step = idleReduce(state, event, performance.now(), random);
    state = step.state;
    run(step.effects);
    reschedule();
  }

  run(init.effects);
  reschedule();

  return {
    retarget: (next) => dispatch({ type: 'retarget', input: next }),
    interact: () => dispatch({ type: 'interact' }),
    pause: (reason) => dispatch({ type: 'pause', reason }),
    resume: (reason) => dispatch({ type: 'resume', reason }),
    dispose() {
      disposed = true;
      if (timer !== null) clearTimeout(timer);
      timer = null;
      scheduled = null;
    },
    state: () => state,
  };
}
