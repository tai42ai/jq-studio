import lint, { layers } from '@tai42/lint/eslint';

const root = import.meta.dirname;

// The parts: each folder under src, and the files directly under it.
const PARTS = ['components', 'hooks', 'nodes', 'primitives', 'utils'];
const elements = PARTS.map((part) => ({
  type: part,
  pattern: `src/${part}`,
  partialMatch: false,
}));
const files = [{ category: 'root', pattern: 'src/*' }];

/** @param {string[]} parts */
const toParts = (...parts) => ({ to: { element: { types: parts } } });
const toRoot = { to: { file: { categories: ['root'] } } };
/** @param {string[]} modules */
const toModules = (...modules) => ({ to: { module: { origin: 'external', source: modules } } });

const policies = [
  {
    from: { element: { types: ['components'] } },
    allow: [toParts('hooks', 'primitives', 'utils'), toRoot, toModules('clsx', 'lucide-react')],
  },
  {
    from: { element: { types: ['hooks'] } },
    allow: [toParts('nodes', 'utils'), toRoot, toModules('@xyflow/react', 'react')],
  },
  {
    from: { element: { types: ['nodes'] } },
    allow: [
      toParts('primitives', 'utils'),
      toRoot,
      toModules('@xyflow/react', 'clsx', 'lucide-react', 'react'),
    ],
  },
  {
    from: { element: { types: ['primitives'] } },
    allow: [toModules('@radix-ui/*', 'lucide-react', 'react')],
  },
  {
    from: { element: { types: ['utils'] } },
    allow: [toRoot, toModules('@xyflow/react', 'jq-web')],
  },
  {
    from: { file: { categories: ['root'] } },
    allow: [toParts(...PARTS), toRoot, toModules('@xyflow/react', 'clsx', 'lucide-react', 'react')],
  },
];
const testPolicies = [
  {
    allow: [toModules('@testing-library/*', 'vitest'), { to: { module: { origin: 'core' } } }],
  },
];

export default [
  ...lint(root),
  // A project of its own, with its own lock file and configuration.
  { basePath: root, ignores: ['e2e/**'] },
  ...layers(root, elements, files, policies, testPolicies),
  // The editor is the product any app imports, so it depends on no design system and no host: a
  // host substitutes its own components through `PrimitivesProvider`.
  {
    basePath: root,
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@tai42/studio-sdk', '@tai42/studio-sdk/*'],
              message:
                'jq-studio is design-system-agnostic: render through src/primitives, and let a host substitute its own components via PrimitivesProvider — never import @tai42/studio-sdk.',
            },
          ],
        },
      ],
    },
  },
];
