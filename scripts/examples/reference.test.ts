// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { EXAMPLE_FILES, extractShown } from '../../src/content/build/examples.ts';
import { checkExample, findExamples, LANGUAGES } from './checks.ts';

const root = resolve(import.meta.dirname, '../..');
const REFERENCE = 'content/courses/data-structures/hash-maps/collisions-and-load-factor';

// The mockup's tabs in docs/design/explorations/06-lesson.html (CODE.Python, CODE.JavaScript, CODE.Go).
const SHOWN = {
  python: `# look up a key in a table that uses chaining
def get(table, key):
    bucket = table.buckets[hash(key) % len(table.buckets)]
    for k, v in bucket:
        if k == key:
            return v
    return None`,
  javascript: `// look up a key in a table that uses chaining
// (hash is your own function returning a non-negative integer)
function get(table, key) {
  const bucket = table.buckets[hash(key) % table.buckets.length];
  for (const [k, v] of bucket) {
    if (k === key) return v;
  }
  return undefined;
}`,
  go: `// look up a key in a table that uses chaining
// (hash is your own func(string) uint32)
func (t *Table) Get(key string) (int, bool) {
	bucket := t.buckets[hash(key)%uint32(len(t.buckets))]
	for _, e := range bucket {
		if e.key == key {
			return e.value, true
		}
	}
	return 0, false
}`,
};

describe('the Hash Maps lookup reference example', () => {
  test('is found and passes the static checks', () => {
    const example = findExamples(root).find((found) => found.rel === REFERENCE);
    expect(example).toBeDefined();
    if (example) expect(checkExample(example)).toEqual([]);
  });

  test.each(LANGUAGES)('%s shows exactly the mockup tab', (language) => {
    const source = readFileSync(join(root, REFERENCE, EXAMPLE_FILES[language][0]), 'utf8');
    // gofmt always puts a blank line between a func's closing brace and the next comment, so the
    // Go region ends with one extra newline after the mockup's last line.
    const trailing = language === 'go' ? '\n' : '';
    expect(extractShown(source)).toBe(SHOWN[language] + trailing);
  });
});
