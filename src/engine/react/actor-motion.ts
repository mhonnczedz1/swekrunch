import { placeActor } from '../dom/place-actor.ts';
import { hopHeight, hopPoint, referenceSquash, squashTransform } from '../core/hop.ts';
import type { Vec3 } from '../core/types.ts';
import type { MoveOptions, MoveOutcome } from './types.ts';

export interface ActorState {
  g: SVGGElement | null;
  /** The live position: the last drawn frame. */
  at: Vec3;
  /** The extra transform (squash) of the last drawn frame. */
  extra: string;
  run: { frame: number; resolve(outcome: MoveOutcome): void } | null;
}

export interface MotionContext {
  svg(): SVGSVGElement | null;
  u(): number;
}

/** Draws the actor at its live position. Does nothing until its group is in the svg. */
export function drawActor(state: ActorState, ctx: MotionContext): void {
  const svg = ctx.svg();
  if (svg && state.g) placeActor(svg, state.g, state.at, ctx.u(), state.extra);
}

/** Stops a running move, which resolves 'interrupted'. */
export function interruptMove(state: ActorState): void {
  const run = state.run;
  if (!run) return;
  state.run = null;
  cancelAnimationFrame(run.frame);
  run.resolve('interrupted');
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Hops the actor to `to` on `requestAnimationFrame`, starting from its live position. */
export function moveActor(state: ActorState, ctx: MotionContext, to: Vec3, opts: MoveOptions): Promise<MoveOutcome> {
  interruptMove(state);
  if (opts.reducedMotion ?? prefersReducedMotion()) {
    state.at = to;
    state.extra = '';
    drawActor(state, ctx);
    return Promise.resolve('done');
  }
  const from = state.at;
  const height = opts.height ?? hopHeight(from, to);
  const squash = opts.squash ?? referenceSquash;
  const easing = opts.easing ?? ((t: number) => t);
  const start = performance.now();
  return new Promise<MoveOutcome>((resolve) => {
    const run: NonNullable<ActorState['run']> = { frame: 0, resolve };
    state.run = run;
    const step = (): void => {
      if (state.run !== run) return;
      const t = Math.min(1, (performance.now() - start) / opts.durationMs);
      if (t >= 1) {
        state.at = to;
        state.extra = '';
        state.run = null;
        drawActor(state, ctx);
        resolve('done');
        return;
      }
      state.at = hopPoint(from, to, easing(t), height);
      state.extra = squashTransform(ctx.u(), squash(t));
      drawActor(state, ctx);
      run.frame = requestAnimationFrame(step);
    };
    run.frame = requestAnimationFrame(step);
  });
}
