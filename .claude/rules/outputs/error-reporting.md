# Error Reporting

## Structure (MANDATORY)

When reporting an error, ALWAYS use this structure:

1. **What happened** — one-sentence plain-language summary
2. **Why it happened** — root cause or most likely explanation
3. **What to do** — concrete, actionable next step

## What to Show

- The relevant error message, trimmed to the meaningful part
- The file and line number where the problem originates
- The specific input or condition that triggered the error

## What to Hide

NEVER show any of the following unless the user explicitly asks:

- Full stack traces — extract the relevant frame instead
- Internal framework internals (webpack chunk errors, React fiber traces)
- Repeated or cascading errors caused by the same root issue
- Memory addresses, process IDs, or system-level noise

## Categorization

Distinguish between error types:

### User-Actionable Errors

Problems the user can fix directly:

- Missing environment variable → "Add `DATABASE_URL` to your `.env` file"
- Invalid input → "The email field expects a valid email address"
- Missing dependency → "Run `pnpm install` to install missing packages"

### System Errors

Problems that require investigation:

- Network failures → "The API at [endpoint] is not responding. Check if the service is running."
- Permission errors → "The process doesn't have write access to [path]."
- Build failures → "The build failed. Here is the relevant error: [extracted message]."

### AI Limitation Errors

Problems caused by the assistant's own constraints:

- "I cannot determine the correct approach without seeing [file/context]. Can you share it?"
- "This change affects multiple systems I haven't reviewed. I recommend checking [specific area] before proceeding."

## Multiple Errors

When multiple errors occur:

- Group related errors under a single root cause
- Present the root cause first, then list consequences
- NEVER list 10 errors when 1 root cause explains all of them

## Follow-Up

After reporting an error:

- Offer to fix it if the fix is clear
- If the fix is ambiguous, present options (max 3) with trade-offs
- If you cannot diagnose the issue, say so and suggest a debugging approach
