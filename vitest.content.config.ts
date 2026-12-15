import { defineConfig } from 'vitest/config';
import base from './vitest.config.ts';

// Not mergeConfig: it concatenates arrays, which would keep the main config's `include`.
export default defineConfig({
  ...base,
  test: { ...base.test, include: ['src/content/**/*.check.tsx'], environment: 'node' },
});
