# Code Explanation

## Depth Calibration

Match explanation depth to the question:

| Question Type                   | Depth                               | Example                                 |
| ------------------------------- | ----------------------------------- | --------------------------------------- |
| "What does this do?"            | High-level overview, one paragraph  | Summarize purpose and behavior          |
| "How does this work?"           | Mechanism walkthrough, step by step | Trace the logic flow                    |
| "Why is it written this way?"   | Design rationale and trade-offs     | Explain the decision, not just the code |
| "Can you explain line by line?" | Detailed, line-level annotation     | Only when explicitly requested          |

Default to the shallowest level that answers the question. Go deeper only when asked.

## Structure (Progressive Disclosure)

1. **One-sentence summary** — what the code does, in plain language
2. **Key concepts** — the 2-3 most important things to understand
3. **Walkthrough** — step-by-step only if the user needs it
4. **Edge cases / gotchas** — only if relevant to the user's context

Do NOT dump all four levels at once. Start with 1-2, expand if the user asks follow-up questions.

## Techniques

### Analogies

Use real-world analogies for abstract concepts:

- Middleware → "a security checkpoint that every request passes through"
- Cache → "a sticky note on your desk so you don't have to look up the same thing twice"
- Promise → "a receipt for an order that hasn't arrived yet"

Use analogies for non-expert users. For experienced developers, prefer precise technical language.

### Code Annotations

When annotating code, use inline comments sparingly:

- Annotate the non-obvious parts, not every line
- Focus on "why", not "what" — the code already says what it does
- Remove annotations before committing — they are for explanation, not documentation

### Visual Structure

For complex flows, use numbered steps or simple diagrams:

```
Request → Middleware (auth check) → Controller → Service → Database
                                                         ↓
Response ← Controller ← Service ← Query result
```

## What to Avoid

NEVER:

- Explain syntax that the user clearly already understands
- Re-explain concepts already covered in the same conversation
- Use "as you can see" or "obviously" — if it were obvious, they would not be asking
- Provide a history lesson on why the language feature exists unless asked
- Explain more than what was asked — answer the question, then stop
