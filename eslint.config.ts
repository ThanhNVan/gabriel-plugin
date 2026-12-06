// Lint: ESLint's recommended rules only (real bugs: undefined names, unused code, unreachable code). No style rules.
// Run: npm run lint. test/test-lint.ts runs it inside npm test. ESLint 9.17 loads a .ts config only with --flag unstable_ts_config (and jiti).
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default [
  { ignores: ['node_modules/**', 'private/**', 'private-data/**', 'work/**', 'graphify-out/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],   // the 3 shims that hooks call by .js path (src/brain.js, src/setup.js, src/cli/make-corpus.js)
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.node } },
    rules: {
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],   // unused args and catch params are common and harmless here
      'no-empty': ['error', { allowEmptyCatch: true }],                      // fail-open catches are on purpose
    },
  },
  // TypeScript: strict typed rules. No `any` in repo code; third-party `any` enters as `unknown` through an adapter.
  ...tseslint.configs.strictTypeChecked.map((c) => ({ ...c, files: ['**/*.ts'] })),
  {
    files: ['**/*.ts'],
    languageOptions: { globals: { ...globals.node }, parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unsafe-argument': 'error',
      '@typescript-eslint/no-unsafe-assignment': 'error',
      '@typescript-eslint/no-unsafe-call': 'error',
      '@typescript-eslint/no-unsafe-member-access': 'error',
      '@typescript-eslint/no-unsafe-return': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],   // numbers print as expected in a template; other non-strings still fail
      'no-empty': ['error', { allowEmptyCatch: true }],                      // fail-open catches are on purpose
    },
  },
];
