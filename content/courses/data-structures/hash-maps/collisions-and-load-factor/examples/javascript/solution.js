class Table {
  constructor(size = 8) {
    this.buckets = Array.from({ length: size }, () => []);
  }
}

// A simple string hash: a non-negative 32-bit integer.
function hash(key) {
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    h = Math.imul(h, 31) + key.charCodeAt(i);
  }
  return h >>> 0;
}

function put(table, key, value) {
  const bucket = table.buckets[hash(key) % table.buckets.length];
  for (const entry of bucket) {
    if (entry[0] === key) {
      entry[1] = value;
      return;
    }
  }
  bucket.push([key, value]);
}

// region show
// look up a key in a table that uses chaining
// (hash is your own function returning a non-negative integer)
function get(table, key) {
  const bucket = table.buckets[hash(key) % table.buckets.length];
  for (const [k, v] of bucket) {
    if (k === key) return v;
  }
  return undefined;
}
// endregion

export { Table, hash, put, get };
