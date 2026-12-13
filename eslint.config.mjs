import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

export default defineConfig([
  globalIgnores([
    '.next/**',
    '.next-gallery/**',
    'out/**',
    'coverage/**',
    'blob-report/**',
    'node_modules/**',
    'test-results/**',
    'playwright-report/**',
    '.superpowers/**',
    'docs/design/explorations/**',
    'src/content/generated/**',
    'next-env.d.ts',
  ]),
  ...nextVitals,
  ...nextTypescript,
  {
    // Node-only code stays in the content build. The app (and everything it bundles) never imports it.
    files: ['app/**/*.{ts,tsx}', 'src/**/*.{ts,tsx}'],
    ignores: [
      'src/content/build/**',
      '**/*.test.ts',
      '**/*.test.tsx',
      '**/*.check.tsx',
      // Vitest-only helper that takes the build's `ContentIssue` type (erased at compile time).
      'src/content/figure-check.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/content/build/**', '**/build/**', 'build/**', './build/**', '../build/**'],
              message: 'The content build is Node-only. App code reads src/content/api.ts instead.',
            },
            { group: ['node:*'], message: 'Node modules are for the content build only (src/content/build/).' },
          ],
        },
      ],
    },
  },
]);
