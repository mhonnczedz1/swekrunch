import { describe, expect, it } from 'vitest';
import { seededOrder } from './shuffle';

const ITEMS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

describe('seededOrder', () => {
  it('gives the same order for the same seed, every time', () => {
    const first = seededOrder(ITEMS, 'run-1:a');
    for (let i = 0; i < 5; i++) expect(seededOrder([...ITEMS], 'run-1:a')).toEqual(first);
  });

  it('returns a permutation of the input', () => {
    for (const seed of ['run-1:a', 'run-2:a', 'x', '', 'a long seed with spaces and ünïcode ✓']) {
      const order = seededOrder(ITEMS, seed);
      expect(order, seed).toHaveLength(ITEMS.length);
      expect([...order].sort(), seed).toEqual([...ITEMS].sort());
    }
  });

  it('does not change the input, and returns a new array', () => {
    const input = Object.freeze([...ITEMS]);
    const order = seededOrder(input, 'run-1:a');
    expect(input).toEqual(ITEMS);
    expect(order).not.toBe(input);
  });

  it('moves at least one 8-item order away from file order for seeds run-1:a to run-5:a', () => {
    const orders = [1, 2, 3, 4, 5].map((n) => seededOrder(ITEMS, `run-${n}:a`));
    expect(orders.some((order) => order.join() !== ITEMS.join())).toBe(true);
  });

  it('gives different orders for different seeds', () => {
    const orders = new Set(Array.from({ length: 20 }, (_, n) => seededOrder(ITEMS, `run-${n}:a`).join()));
    expect(orders.size).toBeGreaterThan(10);
  });

  it('does not always put the same item first', () => {
    const firsts = new Set(
      Array.from({ length: 200 }, (_, n) => seededOrder(['a', 'b', 'c', 'd'], `seed-${n}`)[0]),
    );
    expect(firsts).toEqual(new Set(['a', 'b', 'c', 'd']));
  });

  it('depends on the seed text, not only its length', () => {
    const orders = new Set(['aaaa', 'aaab', 'baaa', 'abaa', 'aaba'].map((seed) => seededOrder(ITEMS, seed).join()));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('handles empty and single-item lists', () => {
    expect(seededOrder([], 'run-1:a')).toEqual([]);
    expect(seededOrder(['only'], 'run-1:a')).toEqual(['only']);
  });
});
