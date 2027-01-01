import path from 'node:path';

import lint from '@tai42/lint/eslint';

const root = path.resolve(import.meta.dirname, '..');

export default [
  ...lint(root),
  // Written by Playwright: the report carries the trace viewer's scripts.
  { basePath: root, ignores: ['e2e/playwright-report/**'] },
];
