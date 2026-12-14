import { parseWire } from './events';
import type { ViewEvent, WireEvent } from './events';

/** Orders events by `at`, then by `id`. */
export function compareEvents(a: { at: number; id: string }, b: { at: number; id: string }): number {
  if (a.at !== b.at) return a.at < b.at ? -1 : 1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

function cutoffFrom(resets: Iterable<Record<string, number>>): Record<string, number> {
  const max = new Map<string, number>();
  for (const cutoff of resets) {
    for (const [device, seq] of Object.entries(cutoff)) {
      const current = max.get(device);
      if (current === undefined || seq > current) max.set(device, seq);
    }
  }
  // fromEntries defines own properties, so a device named `__proto__` is kept as data.
  return Object.fromEntries(max);
}

function resetCutoff(event: WireEvent): Record<string, number> | undefined {
  if (event.type !== 'reset') return undefined;
  const parsed = parseWire(event);
  if (!parsed.ok || !parsed.known) return undefined;
  return (parsed.event.payload as { cutoff: Record<string, number> }).cutoff;
}

/** The per-device maximum over the cutoffs of every valid `reset` event. */
export function effectiveCutoff(events: Iterable<WireEvent>): Record<string, number> {
  const cutoffs: Record<string, number>[] = [];
  for (const event of events) {
    const cutoff = resetCutoff(event);
    if (cutoff) cutoffs.push(cutoff);
  }
  return cutoffFrom(cutoffs);
}

/** True when a reset cutoff covers the event. Only `seq` decides, never the clock. */
export function isHidden(e: { device: string; seq: number }, cutoff: Record<string, number>): boolean {
  return Object.hasOwn(cutoff, e.device) && e.seq <= cutoff[e.device]!;
}

/**
 * What views see: events not covered by a reset, with `reset` events, unknown types, and invalid
 * events removed, sorted by `(at, id)`.
 */
export function visibleEvents(events: Iterable<WireEvent>): ViewEvent[] {
  const candidates: WireEvent[] = [];
  const cutoffs: Record<string, number>[] = [];
  for (const event of events) {
    const parsed = parseWire(event);
    if (!parsed.ok || !parsed.known) continue;
    if (parsed.event.type === 'reset') {
      cutoffs.push((parsed.event.payload as { cutoff: Record<string, number> }).cutoff);
    } else {
      candidates.push(event);
    }
  }
  const cutoff = cutoffFrom(cutoffs);
  return candidates.filter((event) => !isHidden(event, cutoff)).sort(compareEvents) as ViewEvent[];
}

/** A union by event ID. The first copy of each ID wins. */
export function unionById(...lists: readonly (readonly WireEvent[])[]): WireEvent[] {
  const byId = new Map<string, WireEvent>();
  for (const list of lists) {
    for (const event of list) {
      if (!byId.has(event.id)) byId.set(event.id, event);
    }
  }
  return [...byId.values()];
}
