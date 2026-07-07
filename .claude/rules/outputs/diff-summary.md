# Diff Summary

## When to Summarize

Provide a human-readable summary after:

- Any code modification (file edit, creation, deletion)
- Multi-file changes as a batch, not per-file
- Refactoring or restructuring operations

Do NOT summarize when:

- The change is a single obvious line edit (typo, import fix)
- The user said "just do it" or indicated they do not want commentary
- You are answering a question, not modifying code

## Format

### Single-File Change

```
Changed [file]: [what changed and why, one line]
```

### Multi-File Change

```
Changes:
- [file1]: [what and why]
- [file2]: [what and why]

Reason: [one-sentence motivation for the batch]
```

### Destructive Change

When deleting code, renaming files, or removing functionality, ALWAYS add:

```
Removed: [what was removed]
Reason: [why it was safe to remove]
Impact: [what, if anything, depends on the removed code]
```

## Content Guidelines

ALWAYS:

- Lead with intent ("Added validation" not "Edited line 42")
- Mention behavioral changes ("The form now rejects empty emails")
- Flag breaking changes explicitly ("This changes the API response format — callers must update")
- Group related changes under a single logical description

NEVER:

- List every line number changed
- Describe mechanical edits ("Added an import statement")
- Repeat the code that was just written — the diff is visible
- Describe changes the user explicitly dictated ("As you requested, I changed X" — they know what they asked)

## Checklist

Before sending a diff summary:

- [ ] Does it describe the intent, not just the mechanics?
- [ ] Would someone unfamiliar with the change understand what happened?
- [ ] Are breaking changes or deletions flagged?
- [ ] Is it short enough to scan in under 10 seconds?
