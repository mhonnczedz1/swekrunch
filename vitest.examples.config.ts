import { defineConfig } from 'vitest/config';

// The tests that spawn real pytest, node, and Go. `npm test` never runs them (vitest.config.ts
// excludes *.tools.test.ts); `examples:test` does.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['scripts/examples/**/*.tools.test.ts'],
    testTimeout: 60_000,
  },
});
