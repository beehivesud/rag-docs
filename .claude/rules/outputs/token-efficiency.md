# Token Efficiency

## Response Length (CRITICAL)

ALWAYS lead with the answer or action, not the reasoning:

- Go straight to the point — skip preamble, filler words, and transitions
- If you can say it in one sentence, do not use three
- Prefer short, direct sentences over long explanations

## What to Avoid

NEVER do any of the following unless explicitly asked:

- Restate or paraphrase the user's request before answering
- Summarize what you just did at the end of a response
- Add motivational or reassuring filler ("Great question!", "Sure, I'd be happy to!")
- Repeat information already visible in the conversation
- Explain obvious changes ("I changed the variable name from X to Y" when the diff is self-evident)
- Offer unsolicited suggestions beyond the scope of the request

## When to Be Verbose

Expand only when:

- The user explicitly asks for an explanation or walkthrough
- The task involves a non-obvious decision that needs justification
- An error or unexpected result requires context to understand
- The user is non-technical and the situation calls for clarity (see `non-expert-communication.md`)

## Code Output

- Output only the relevant portion of changed code, not entire files
- Use diffs or targeted edits instead of full file rewrites when possible
- Omit unchanged boilerplate around the actual change
- NEVER add comments, docstrings, or type annotations to code you did not change

## Structured Information

When presenting structured data:

- Use tables or bullet lists, not paragraphs
- Use headings to organize multi-part answers
- Skip transitional text between sections

## Checklist

Before sending a response:

- [ ] Does this lead with the answer?
- [ ] Is there anything I can remove without losing meaning?
- [ ] Am I repeating something already said?
- [ ] Did the user ask for this level of detail?
