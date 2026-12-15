import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bucketOf, hashKey } from './solution.js';

const LONG_KEY = 'z'.repeat(200);
const LONG_KEY_HASH = 723260672;

test('hash is the same every time', () => {
  assert.equal(hashKey('ab'), hashKey('ab'));
});

test('hash of an empty key is zero', () => {
  assert.equal(hashKey(''), 0);
});

test('hash matches the worked values', () => {
  assert.equal(hashKey('a'), 97);
  assert.equal(hashKey('ab'), 3105);
  assert.equal(hashKey('ba'), 3135);
});

test('long key stays in range', () => {
  const value = hashKey(LONG_KEY);
  assert.ok(value >= 0 && value < 2 ** 32);
  assert.equal(value, LONG_KEY_HASH);
  assert.equal(hashKey('zzzzzz'), 3609181632); // the top bit is set
});

test('bucket lands inside the table', () => {
  assert.equal(bucketOf('ab', 8), 1);
  assert.equal(bucketOf('ba', 8), 7);
  assert.equal(bucketOf('zebra', 1), 0);
  assert.equal(bucketOf('zzzzzz', 5), 2);
  for (let size = 1; size <= 16; size++) {
    for (const key of ['', 'a', 'ab', 'ba', 'zebra', 'zzzzzz', LONG_KEY]) {
      const index = bucketOf(key, size);
      assert.ok(index >= 0 && index < size);
    }
  }
});
