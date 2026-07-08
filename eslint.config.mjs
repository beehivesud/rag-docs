import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import sonarjs from 'eslint-plugin-sonarjs'
import security from 'eslint-plugin-security'
import zod from 'eslint-plugin-zod'

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Prisma client is generated, not authored — never lint it.
    'src/generated/**',
    // Skill/tooling scripts vendored by Claude Code — not application source.
    '.agents/**',
    '.claude/**',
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
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      // Too noisy with TypeScript's own narrowing; disabled per tooling rules.
      'security/detect-object-injection': 'off',
    },
  },
  {
    // Seed/data scripts legitimately contain test credentials and use
    // non-crypto randomness — not production code paths.
    files: ['prisma/**'],
    rules: {
      'sonarjs/no-hardcoded-passwords': 'off',
      'sonarjs/pseudo-random': 'off',
    },
  },
  {
    // Vendored shadcn/ui primitives: non-crypto id generation is intentional.
    files: ['src/components/ui/**'],
    rules: {
      'sonarjs/pseudo-random': 'off',
    },
  },
])

export default eslintConfig
