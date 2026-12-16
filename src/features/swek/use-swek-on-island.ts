'use client';

// Swek's idle hops on an island scene: the actor prop, the scene handle, and every pause rule.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { ActorSpec, VoxelSceneHandle } from '@/engine/react';
import type { Vec3 } from '@/features/path';
import { motion, useReducedMotion } from '@/ui';
import { startIdleHops } from './idle-driver';
import type { IdleHopper } from './idle-driver';
import type { IdleInput, PauseReason } from './idle-machine';
import type { SwekSpot } from './spot';
import { SWEK_ID } from './stage';

const INTERACTIONS = ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart', 'scroll'] as const;
const PASSIVE_CAPTURE = { passive: true, capture: true } as const;

const sameVec = (a: Vec3 | null, b: Vec3 | null) =>
  a === b || (a !== null && b !== null && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]);
const sameVecs = (a: readonly Vec3[], b: readonly Vec3[]) => a.length === b.length && a.every((v, i) => sameVec(v, b[i]!));
const sameSpot = (a: IdleInput, b: IdleInput) =>
  a.homeLessonId === b.homeLessonId && sameVec(a.home, b.home) && sameVecs(a.targets, b.targets) && sameVecs(a.tops, b.tops);

/** Whether the section's svg is drawn: a culled island has `data-rendered="false"`. */
const isDrawn = (section: HTMLElement | null): boolean =>
  section === null || section.querySelector('svg')?.getAttribute('data-rendered') === 'true';

export function useSwekOnIsland(spot: SwekSpot | null): {
  actors: readonly ActorSpec[];
  sceneRef: RefObject<VoxelSceneHandle | null>;
  sectionRef: RefObject<HTMLElement | null>;
} {
  const sceneRef = useRef<VoxelSceneHandle | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const reduced = useReducedMotion();

  // The home from when this unit was first seen. Later homes reach him through `retarget`, so the
  // scene's by-value actors prop never snaps him back to an old spot.
  const [first, setFirst] = useState<{ unitId: string; home: Vec3 } | null>(null);
  const unitId = spot?.unitId ?? null;
  const anchor = spot ? (first && first.unitId === spot.unitId ? first : { unitId: spot.unitId, home: spot.home }) : null;
  if (anchor && anchor !== first) setFirst(anchor);
  const anchorHome = anchor?.home;
  const actors = useMemo<readonly ActorSpec[]>(() => (anchorHome ? [{ id: SWEK_ID, at: anchorHome }] : []), [anchorHome]);

  const spotRef = useRef(spot);
  const reducedRef = useRef(reduced);
  const hopperRef = useRef<IdleHopper | null>(null);
  const appliedRef = useRef<IdleInput | null>(null);
  useEffect(() => {
    spotRef.current = spot;
    reducedRef.current = reduced;
  });

  // One hopper per unit, with its listeners and observer. The section and scene refs must be attached in the
  // same commit as the unit's first spot (the island mounts with its unit): this effect does not rerun when a ref is set later.
  useEffect(() => {
    const handle = sceneRef.current;
    const initial = spotRef.current;
    if (unitId === null || !handle || !initial) return;
    const section = sectionRef.current;
    const hidden = () => document.visibilityState === 'hidden';

    const paused: PauseReason[] = [];
    if (hidden()) paused.push('hidden');
    if (!isDrawn(section)) paused.push('offscreen');
    if (reducedRef.current) paused.push('reduced');
    const hopper = startIdleHops(handle, initial, { hopMs: motion.duration.slow, paused });
    hopperRef.current = hopper;
    appliedRef.current = initial;

    const onVisibility = () => (hidden() ? hopper.pause('hidden') : hopper.resume('hidden'));
    const onInteract = () => hopper.interact();
    const onMutation = () => (isDrawn(section) ? hopper.resume('offscreen') : hopper.pause('offscreen'));
    document.addEventListener('visibilitychange', onVisibility);
    for (const type of INTERACTIONS) window.addEventListener(type, onInteract, PASSIVE_CAPTURE);
    const observer = new MutationObserver(onMutation);
    if (section) observer.observe(section, { attributes: true, attributeFilter: ['data-rendered'], subtree: true });

    return () => {
      observer.disconnect();
      for (const type of INTERACTIONS) window.removeEventListener(type, onInteract, PASSIVE_CAPTURE);
      document.removeEventListener('visibilitychange', onVisibility);
      hopper.dispose();
      if (hopperRef.current === hopper) hopperRef.current = null;
    };
  }, [unitId]);

  // Reduced motion follows the media query while the hopper lives.
  useEffect(() => {
    const hopper = hopperRef.current;
    if (!hopper) return;
    if (reduced) hopper.pause('reduced');
    else hopper.resume('reduced');
  }, [reduced, unitId]);

  // The same unit with other values (compared by value): retarget.
  useEffect(() => {
    const hopper = hopperRef.current;
    if (!hopper || !spot) return;
    if (appliedRef.current && sameSpot(appliedRef.current, spot)) return;
    appliedRef.current = spot;
    hopper.retarget(spot);
  }, [spot]);

  return { actors, sceneRef, sectionRef };
}
