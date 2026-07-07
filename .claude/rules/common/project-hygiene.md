# Project Hygiene

## Package Manager

Use ONE package manager per project. Match `packageManager` field in `package.json`.

- Keep only the corresponding lockfile (`pnpm-lock.yaml` for pnpm, `package-lock.json` for npm). Delete the other.
- Add the unused lockfile to `.gitignore` to prevent accidental recreation.
- `@types/*` packages belong in `devDependencies`, not `dependencies`.

## .gitignore

The `.gitignore` must cover at minimum:

- Environment files with real values (`.env.local`, `.env.production`, `env.local.template`)
- IDE-specific config not shared by the team (`.idea/`, `.vscode/settings.json`, `cursor-prompt-*.md`)
- OS artifacts (`.DS_Store`, `Thumbs.db`)
- Build output (`node_modules/`, `.next/`, `dist/`, `out/`)

Never commit secret values, not even in template files. Use `.env.example` with placeholder values only:

```bash
# .env.example
NOTION_API_KEY=your_key_here
DATABASE_ID=your_database_id_here
```

If secrets were committed in the past, rotate them immediately and scrub from history with BFG Repo-Cleaner or `git filter-repo`.

## Project Governance Files

Every shared repository must include:

- `CONTRIBUTING.md` — how to set up the project, branch naming, commit conventions, PR process
- `CODEOWNERS` (in `.github/`) — maps paths to responsible reviewers
- `.github/pull_request_template.md` — standardized PR description with summary, test plan, checklist

## Documentation Organization

Documentation files belong in `docs/`, not the project root. The root should contain only:

- `README.md` — project overview, quick start, architecture summary
- `CONTRIBUTING.md` — contribution guide
- `CHANGELOG.md` — if maintained
- Config files (`.env.example`, `package.json`, `tsconfig.json`, etc.)

Move implementation notes, debug logs, checklists, and fix descriptions to `docs/` or remove them if obsolete. A root with 20+ markdown files signals unmanaged documentation debt.

## AI Assistant Configuration

### Cursor IDE

Store configuration under `.cursor/` at the project root:

```text
.cursor/
  rules/                    # Rules auto-loaded by Cursor
    common-*.md             # Language-agnostic rules (alwaysApply: true)
    typescript-*.md         # Language-specific rules (globs: ["**/*.ts", "**/*.tsx"])
    <language>-*.md         # Other language rules
  skills/                   # Reusable skill definitions
    <skill-name>/SKILL.md
```

- Rules use YAML frontmatter with `description`, `globs`, and `alwaysApply` fields.
- Language-specific rules extend common rules — never duplicate content.
- Commit `.cursor/rules/` to the repository so the whole team shares the same AI behavior.
- Do NOT commit `.cursor/settings.json` or other user-specific Cursor config.

### Claude Code

Store configuration under `.claude/` or use `CLAUDE.md` files:

```text
.claude/
  settings.json             # Project-level settings (hooks, permissions)
  agents/                   # Custom agent definitions
  commands/                 # Slash commands
CLAUDE.md                   # Main instruction file (always loaded)
```

- `CLAUDE.md` at the root is the primary entry point — always loaded into context.
- Keep `CLAUDE.md` concise: project overview, critical conventions, pointers to detailed rules.
- Use `~/.claude/rules/` for user-level rules shared across all projects.
- Use `~/.claude/agents/` for personal agent definitions.
- Commit `CLAUDE.md` and `.claude/commands/` to the repo. Do NOT commit `~/.claude/` user config.

### Shared Strategy

- Maintain rules in a central playbook repository, then symlink or copy to each project.
- Common rules are the single source of truth — language-specific rules only add, never repeat.
- Review and update AI rules alongside code reviews. Stale rules cause AI drift.
- Document which rules exist and their purpose in the playbook `README.md`.
