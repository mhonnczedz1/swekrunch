'use client';

import { EMPTY_FACTS, type NavFacts } from './facts';

/** Every fact is null until the sources are wired (path-home Task 15). */
export function useNavFacts(): NavFacts {
  return EMPTY_FACTS;
}
