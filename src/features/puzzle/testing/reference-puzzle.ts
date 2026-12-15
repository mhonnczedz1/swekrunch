import type { Puzzle } from '@/content/schema';

/**
 * The put(key, value) puzzle from the mockup (`06-lesson.html`, the Build step), plus the
 * "append before resize" rule from content-format Task 9. Test data only: the real lesson comes
 * from content.
 */
export const REFERENCE_PUZZLE: Puzzle = {
  prompt: 'Put the pieces of put(key, value) in order',
  blocks: [
    { id: 'e', text: 'append (key, value) to bucket', indent: 0 },
    {
      id: 'x',
      text: 'set i = hash(key)',
      indent: 0,
      distractor:
        'hash(key) can be any large number, so it can point past the end of the table. You need the mod.',
    },
    { id: 'c', text: 'for each entry in bucket', indent: 0 },
    { id: 'g', text: 'set count = count + 1', indent: 0 },
    { id: 'a', text: 'set i = hash(key) mod size(buckets)', indent: 0 },
    { id: 'f', text: 'if count / size(buckets) > 0.75: resize()', indent: 0 },
    { id: 'd', text: 'if entry.key == key: set entry.value = value, return', indent: 1 },
    { id: 'b', text: 'set bucket = buckets[i]', indent: 0 },
  ],
  rules: [
    { type: 'before', a: 'a', b: 'b', why: 'You need the bucket index before you can pick the bucket.' },
    { type: 'before', a: 'b', b: 'c', why: 'Pick the bucket before looping over it.' },
    { type: 'adjacent', a: 'c', b: 'd', why: 'The key check belongs inside the loop.' },
    {
      type: 'before',
      a: 'd',
      b: 'e',
      why: 'Check for an existing key before appending, or you get duplicates.',
    },
    {
      type: 'before',
      a: 'd',
      b: 'g',
      why: 'Only count a new entry after you know the key is not already there.',
    },
    { type: 'before', a: 'g', b: 'f', why: 'Update the count before checking whether to resize.' },
    {
      type: 'before',
      a: 'e',
      b: 'f',
      why: 'Append before resizing. A resize replaces the buckets, so the bucket you picked earlier is gone.',
    },
  ],
  answer: ['a', 'b', 'c', 'd', 'e', 'g', 'f'],
  hints: [
    'Think in this order: find the bucket, look for the key, add it if it is new, then decide whether to grow.',
    'One block computes an index that can land outside the table. That is the one that does not belong.',
  ],
};
