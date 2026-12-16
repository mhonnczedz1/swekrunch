import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

const NODE_SOURCE = '/^node:/';
const DYNAMIC_MESSAGE =
  'The content build and Node modules are for src/content/build/ only. A dynamic import() or require() does not get around that.';

// A module specifier with a `build` path segment (./build, ../build/x.ts, @/content/build).
const BUILD_SOURCE = '/(^|[^A-Za-z0-9_-])build($|[^A-Za-z0-9_-])/';

export default defineConfig([
  globalIgnores([
    '.next/**',
    '.next-gallery/**',
    '.next-update-*/**',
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
    '.venv/**',
    'content/**/examples/**',
  ]),
  ...nextVitals,
  ...nextTypescript,
  {
    // Node-only code stays in the content build. The app (and everything it bundles) never imports it.
    files: ['app/**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}', 'src/**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}'],
    ignores: [
      'src/content/build/**',
      '**/*.test.ts',
      '**/*.test.tsx',
      '**/*.check.tsx',
      // Runs the reference engine in a Node VM, for tests only.
      'src/engine/testing/reference.ts',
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
        // `no-restricted-imports` ignores `import()` and `require()`, so those get their own selectors.
        ...[BUILD_SOURCE, NODE_SOURCE].flatMap((source) => [
          { selector: `ImportExpression[source.value=${source}]`, message: DYNAMIC_MESSAGE },
          { selector: `ImportExpression[source.quasis.0.value.cooked=${source}]`, message: DYNAMIC_MESSAGE },
          { selector: `CallExpression[callee.name='require'][arguments.0.value=${source}]`, message: DYNAMIC_MESSAGE },
          { selector: `CallExpression[callee.name='require'][arguments.0.quasis.0.value.cooked=${source}]`, message: DYNAMIC_MESSAGE },
        ]),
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
  {
    // The engine core is DOM-free so it runs in Node and at build time.
    files: [
      'src/engine/core/**/*.ts',
      'src/engine/themes/**/*.ts',
      'src/engine/backdrop/**/*.ts',
      'src/engine/index.ts',
    ],
    ignores: ['**/*.test.ts', '**/*.test.tsx'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...['document', 'window', 'navigator', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'].map(
          (name) => ({
            name,
            message: 'The engine core is DOM-free. DOM code goes in src/engine/dom/ or src/engine/react/.',
          }),
        ),
      ],
    },
  },
]);
