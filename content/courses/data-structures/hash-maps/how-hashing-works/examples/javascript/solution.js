// region show
// turn a key into a whole number, then into a bucket index
function hashKey(key) {
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    // Math.imul and >>> 0 keep h a non-negative 32-bit integer
    h = (Math.imul(h, 31) + key.charCodeAt(i)) >>> 0;
  }
  return h;
}

function bucketOf(key, size) {
  return hashKey(key) % size;
}
// endregion

export { hashKey, bucketOf };
