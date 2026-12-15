import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

const NODE_SOURCE = '/^node:/';
const DYNAMIC_MESSAGE =
  'The content build and Node modules are for src/content/build/ only. A dynamic import() or require() does not get around that.';

// A module specifier with a `build` path segment (./build, ../build/x.ts, @/content/build).
const BUILD_SOURCE = '/(^|[^A-Za-z0-9_-])build($|[^A-Za-z0-9_-])/';

const APP_FILES = ['app/**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}', 'src/**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}'];
const EXEMPT = ['src/content/build/**', '**/*.test.ts', '**/*.test.tsx', '**/*.check.tsx'];

// `@/server`, relative paths into a `server/` folder, and src/server by path. `next/server` is not matched.
const SERVER_GROUP = ['@/server', '@/server/**', './server', './server/**', '../**/server', '../**/server/**', '**/src/server/**'];

// Module specifiers that reach server code: `@/server`, `./server`, `../x/server`, `.../src/server`. Not `next/server`.
// (`\x2f` is `/`, because esquery regexes cannot contain a literal slash.)
const SERVER_SOURCE = '/^(@\\x2fserver|(\\.\\.?\\x2f)+(.*\\x2f)?server|.*\\x2fsrc\\x2fserver)(\\x2f|$)/';
// Module specifiers that reach client code from the server: `@/store`, `../../ui/button`, and so on.
const CLIENT_SOURCE = '/^(@\\x2f|(\\.\\.\\x2f)+(.*\\x2f)?)(store|ui|features)(\\x2f|$)/';
const SERVER_DYNAMIC_MESSAGE = 'Server code is for app/api and src/server only. A dynamic import() or require() does not get around that.';
const CLIENT_DYNAMIC_MESSAGE = 'Server code never imports client code (store, ui, features). A dynamic import() or require() does not get around that.';

const dynamicSelectors = (source, message) => [
  { selector: `ImportExpression[source.value=${source}]`, message },
  { selector: `ImportExpression[source.quasis.0.value.cooked=${source}]`, message },
  { selector: `CallExpression[callee.name='require'][arguments.0.value=${source}]`, message },
  { selector: `CallExpression[callee.name='require'][arguments.0.quasis.0.value.cooked=${source}]`, message },
];

const BUILD_GROUP = [
  // The bare folder forms (`./build`, `../build`, `**/content/build`) are blocked too.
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
];

function restrictions({ files, ignores, allowNode, extraPatterns, extraSelectors = [] }) {
  const dynamicSources = allowNode ? [BUILD_SOURCE] : [BUILD_SOURCE, NODE_SOURCE];
  return {
    files,
    ignores,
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
        ...dynamicSources.flatMap((source) => [
          { selector: `ImportExpression[source.value=${source}]`, message: DYNAMIC_MESSAGE },
          { selector: `ImportExpression[source.quasis.0.value.cooked=${source}]`, message: DYNAMIC_MESSAGE },
          { selector: `CallExpression[callee.name='require'][arguments.0.value=${source}]`, message: DYNAMIC_MESSAGE },
          { selector: `CallExpression[callee.name='require'][arguments.0.quasis.0.value.cooked=${source}]`, message: DYNAMIC_MESSAGE },
        ]),
        ...extraSelectors,
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              // Type-only imports from the build are erased at compile time, so they are fine anywhere.
              allowTypeImports: true,
              group: BUILD_GROUP,
              message: 'The content build is Node-only. App code reads src/content/api.ts instead.',
            },
            ...(allowNode
              ? []
              : [{ group: ['node:*'], message: 'Node modules are for the content build and the server only.' }]),
            ...extraPatterns,
          ],
        },
      ],
    },
  };
}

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
    '.venv/**',
    'content/**/examples/**',
  ]),
  ...nextVitals,
  ...nextTypescript,
  // Node-only code stays in the content build and the server. The client (and everything it bundles) never imports it.
  restrictions({
    files: APP_FILES,
    ignores: [...EXEMPT, 'src/server/**', 'app/api/**'],
    allowNode: false,
    extraPatterns: [{ group: SERVER_GROUP, message: 'Server code is for app/api and src/server only.' }],
    extraSelectors: dynamicSelectors(SERVER_SOURCE, SERVER_DYNAMIC_MESSAGE),
  }),
  // Route handlers: server code, so Node modules are fine. The content-build ban stays.
  restrictions({
    files: ['app/api/**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}'],
    ignores: EXEMPT,
    allowNode: true,
    extraPatterns: [],
  }),
  // src/server: Node modules are fine, but it never reaches into the client.
  restrictions({
    files: ['src/server/**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}'],
    ignores: EXEMPT,
    allowNode: true,
    extraPatterns: [
      {
        group: [
          '@/store', '@/store/**', '@/ui', '@/ui/**', '@/features', '@/features/**',
          '../**/store', '../**/store/**', '../**/ui', '../**/ui/**', '../**/features', '../**/features/**',
        ],
        message: 'Server code never imports client code (store, ui, features).',
      },
    ],
    extraSelectors: dynamicSelectors(CLIENT_SOURCE, CLIENT_DYNAMIC_MESSAGE),
  }),
]);
