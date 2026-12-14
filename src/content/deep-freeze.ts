// Client-safe. The generated data modules wrap their parsed JSON in this, so no caller can change the shared content.

/** Freezes `value` and everything inside it, and returns it. Plain data only (objects, arrays, primitives). */
export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}
