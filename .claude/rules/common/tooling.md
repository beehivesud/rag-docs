# Tooling Setup

## Code Formatting (Prettier)

Every project must have a shared Prettier config. No formatting debates in code review.

- Add `.prettierrc` (or `prettier` key in `package.json`) to the repo root.
- Add `.prettierignore` for generated files, lockfiles, and build output.
- Use a minimal, opinionated config — avoid per-developer overrides:

```json
{
  "semi": false,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100,
  "tabWidth": 2
}
```

## Linting (ESLint)

ESLint must go beyond framework defaults. Use the flat config format (`eslint.config.mjs`) with these foundation plugins:

- **sonarjs** — code smells, cognitive complexity, duplication detection
- **security** — catches obvious vulnerabilities (eval, non-literal regex, etc.)
- **zod** — enforces Zod schema best practices (no `z.any()`, prefer enums, UUID validation)

### Reference Configuration

```ts
import { defineConfig, globalIgnores } from 'eslint/config'
import sonarjs from 'eslint-plugin-sonarjs'
import security from 'eslint-plugin-security'
import zod from 'eslint-plugin-zod'

export default defineConfig([
  globalIgnores([
    '**/node_modules/**',
    '**/dist/**',
    '**/build/**',
    '**/.turbo/**',
    '**/.next/**',
    '**/out/**',
    '**/.sst/**',
    '**/generated/**',
    '**/*.d.ts',
    '**/coverage/**',
  ]),
  {
    plugins: { sonarjs, security, zod },
    rules: {
      ...sonarjs.configs.recommended.rules,
      ...security.configs.recommended.rules,
      'zod/no-string-schema-with-uuid': 'error',
      'zod/prefer-enum-over-literal-union': 'error',
      'zod/no-any-schema': 'error',
      'zod/no-throw-in-refine': 'error',
      'sonarjs/todo-tag': 'warn',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
      'no-console': 'warn',
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'security/detect-object-injection': 'off',
    },
  },
])
```

### Progressive Rules (post-MVP)

Activate these once the codebase is stable enough to pass them:

```ts
{
  files: ['**/*.ts', '**/*.tsx'],
  rules: {
    'max-lines-per-function': ['warn', { max: 100, skipBlankLines: true, skipComments: true }],
    'max-params': ['warn', { max: 4 }],
    'max-depth': ['warn', { max: 4 }],
    'complexity': ['warn', { max: 10 }],
    'max-lines': ['warn', { max: 400, skipBlankLines: true, skipComments: true }],
  },
}
```

Enable them incrementally — one rule at a time, fix violations, then activate the next.

## Pre-Commit Hooks (Husky + lint-staged)

Every commit must pass formatting and linting automatically. No "fix lint" follow-up commits.

Setup:

```bash
pnpm add -D husky lint-staged
pnpm exec husky init
```

`.husky/pre-commit`:

```bash
pnpm exec lint-staged
```

`package.json` (lint-staged config):

```json
{
  "lint-staged": {
    "*.{ts,tsx,js,jsx}": ["eslint --fix", "prettier --write"],
    "*.{json,md,css}": ["prettier --write"]
  }
}
```

## CI/CD (GitHub Actions)

Every PR must pass automated checks before merge. Minimum viable pipeline:

```yaml
# .github/workflows/ci.yml
name: CI
on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: '.node-version'
          cache: 'pnpm'
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint
      - run: pnpm tsc --noEmit
      - run: pnpm test
      - run: pnpm build
```

### Pipeline Rules

- `--frozen-lockfile` in CI — never let CI mutate the lockfile.
- Type check (`tsc --noEmit`) as a separate step — catch type errors even if the build tool ignores them.
- Fail the pipeline on lint warnings, not just errors. Warnings that nobody fixes are noise.
- Add test coverage reporting when test infrastructure is in place (target: 80%).
- Add E2E tests (`pnpm test:e2e`) as a separate job when Playwright is configured.

## Required package.json Scripts

```json
{
  "scripts": {
    "dev": "...",
    "build": "...",
    "lint": "eslint .",
    "lint:fix": "eslint . --fix",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "prepare": "husky"
  }
}
```

Every project must have `lint`, `format`, `typecheck`, `test`, and `build` scripts. CI depends on them.
