import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupByLength, tally } from './solution.js';

test('tally counts repeated words', () => {
  const counts = tally(['oak', 'elm', 'oak', 'ash', 'oak']);
  assert.equal(counts.get('oak'), 3);
  assert.equal(counts.get('elm'), 1);
  assert.equal(counts.get('ash'), 1);
  assert.equal(counts.size, 3);
});

test('tally of an empty list is empty', () => {
  assert.equal(tally([]).size, 0);
});

test('tally keeps different cases apart', () => {
  const counts = tally(['Oak', 'oak']);
  assert.equal(counts.get('Oak'), 1);
  assert.equal(counts.get('oak'), 1);
});

test('group puts each word under its length', () => {
  const groups = groupByLength(['oak', 'pine', 'elm', 'fir', 'birch']);
  assert.deepEqual(groups.get(3), ['oak', 'elm', 'fir']);
  assert.deepEqual(groups.get(4), ['pine']);
  assert.deepEqual(groups.get(5), ['birch']);
});

test('group of an empty list is empty', () => {
  assert.equal(groupByLength([]).size, 0);
});
