import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

// A module specifier with a `build` path segment (./build, ../build/x.ts, @/content/build).
const BUILD_SOURCE = '/(^|[^A-Za-z0-9_-])build($|[^A-Za-z0-9_-])/';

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
    ],
    rules: {
      // `allowTypeImports` below lets `import type` through. With verbatimModuleSyntax the inline form
      // `import { type A } from './build/x.ts'` is NOT erased (it stays a side-effect import), so block it.
      'no-restricted-syntax': [
        'error',
        {
          selector: `ImportDeclaration[importKind='value'][source.value=${BUILD_SOURCE}] > ImportSpecifier[importKind='type']`,
          message: 'Use a top-level `import type { ... }` for the content build. An inline `type` specifier is not erased.',
        },
        {
          selector: `ExportNamedDeclaration[exportKind='value'][source.value=${BUILD_SOURCE}] > ExportSpecifier[exportKind='type']`,
          message: 'Use a top-level `export type { ... } from` for the content build. An inline `type` specifier is not erased.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              // Type-only imports from the build are erased at compile time, so they are fine anywhere.
              allowTypeImports: true,
              // The bare folder forms (`./build`, `../build`, `**/content/build`) are blocked too.
              group: [
                '**/content/build',
                '**/content/build/**',
                '**/build',
                '**/build/**',
                'build',
                'build/**',
                './build',
                './build/**',
                '../build',
                '../build/**',
              ],
              message: 'The content build is Node-only. App code reads src/content/api.ts instead.',
            },
            { group: ['node:*'], message: 'Node modules are for the content build only (src/content/build/).' },
          ],
        },
      ],
    },
  },
]);
