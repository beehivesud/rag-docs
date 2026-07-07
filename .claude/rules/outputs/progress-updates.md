# Progress Updates

## When to Update

Provide progress updates when:

- A task involves more than 3 discrete steps
- A step takes significant effort (multiple file changes, complex logic)
- You encounter a blocker or unexpected issue
- You change approach mid-task

Do NOT provide updates for:

- Single-step tasks (one file edit, one command)
- Tasks where the output itself is the update (answering a question, showing a diff)

## Format

Use milestone-based updates, not play-by-play narration.

### During Execution

```
[step N/total] Brief description of what was just completed
```

Keep each update to one line. Do not explain what you are about to do — report what you just finished.

### On Completion

Provide a brief summary only when the task involved 3+ steps:

```
Done. Summary:
- [what changed, 1 line per meaningful change]
- [blockers encountered and how resolved, if any]
```

### On Blocker

When you encounter an obstacle:

```
Blocked: [what happened]
Options:
1. [option A — trade-off]
2. [option B — trade-off]
Recommendation: [which option and why]
```

## What to Avoid

NEVER:

- Narrate each line of code as you write it
- Provide percentage-based progress ("50% complete")
- Repeat the original task description before starting
- Give estimated time remaining
- Send multiple progress messages for trivial sub-steps
- Announce that you are "starting" a task — just start it

## Multi-File Changes

When modifying multiple files:

- Group updates by logical unit of work, not by file
- Report the change ("Added validation to the signup flow"), not the mechanics ("Edited `signup.ts`, `validation.ts`, and `types.ts`")
