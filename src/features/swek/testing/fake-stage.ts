// A fake stage that copies the engine's rules: a new place or move for the same ID interrupts the running move.
import type { Vec3 } from '@/features/path';
import type { MoveOutcome, StageMoveOptions, SwekStage } from '../stage';

export type FakeCall =
  | { op: 'place'; id: string; at: Vec3 }
  | { op: 'move'; id: string; to: Vec3; opts: StageMoveOptions };

export interface FakeStage extends SwekStage {
  calls: FakeCall[];
  at(id: string): Vec3 | undefined;
  readonly moving: boolean;
  settle(outcome?: 'done' | 'reject'): void;
}

interface Pending {
  id: string;
  to: Vec3;
  resolve: (o: MoveOutcome) => void;
  reject: (e: Error) => void;
}

export function createFakeStage(): FakeStage {
  const positions = new Map<string, Vec3>();
  const pending = new Map<string, Pending>();
  const calls: FakeCall[] = [];

  const interrupt = (id: string) => {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    p.resolve('interrupted');
  };

  return {
    calls,
    at: (id) => positions.get(id),
    get moving() {
      return pending.size > 0;
    },
    placeActor(id, at) {
      interrupt(id);
      calls.push({ op: 'place', id, at });
      positions.set(id, at);
    },
    moveActor(id, to, opts) {
      interrupt(id);
      calls.push({ op: 'move', id, to, opts });
      return new Promise<MoveOutcome>((resolve, reject) => {
        pending.set(id, { id, to, resolve, reject });
      });
    },
    settle(outcome = 'done') {
      for (const [id, p] of [...pending]) {
        pending.delete(id);
        if (outcome === 'done') {
          positions.set(id, p.to);
          p.resolve('done');
        } else p.reject(new Error('move failed'));
      }
    },
  };
}
