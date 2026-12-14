import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Table, get, put } from './solution.js';

test('get returns the stored value', () => {
  const table = new Table(8);
  put(table, 'cat', 1);
  put(table, 'dog', 2);
  assert.equal(get(table, 'cat'), 1);
  assert.equal(get(table, 'dog'), 2);
});

test('get misses on an empty table', () => {
  const table = new Table(8);
  assert.equal(get(table, 'cat'), undefined);
});

test('get walks a chain', () => {
  const table = new Table(1);
  put(table, 'cat', 1);
  put(table, 'dog', 2);
  put(table, 'elk', 3);
  assert.equal(get(table, 'elk'), 3);
  assert.equal(table.buckets[0].length, 3);
});

test('get misses a key not in the chain', () => {
  const table = new Table(1);
  put(table, 'cat', 1);
  put(table, 'dog', 2);
  assert.equal(get(table, 'owl'), undefined);
});

test('put replaces an existing key', () => {
  const table = new Table(8);
  put(table, 'cat', 1);
  put(table, 'cat', 5);
  assert.equal(get(table, 'cat'), 5);
  const total = table.buckets.reduce((sum, bucket) => sum + bucket.length, 0);
  assert.equal(total, 1);
});
