> This file extends [web/coding-style.md](./coding-style.md) and [web/performance.md](./performance.md) with Next.js App Router conventions.

# Next.js App Router Rules

## Server Components First (CRITICAL)

Every page and layout is a Server Component by default. Add `'use client'` only to the smallest subtree that needs browser APIs (hooks, event handlers, `window`/`document`).

- Never mark an entire page `'use client'`. Extract interactive parts into dedicated Client Components.
- Pass server data as serializable props across the client boundary.
- Place the `'use client'` boundary as deep as possible in the component tree.

## i18n Routing

Maintain ONE route tree under `app/[lang]/`. Never duplicate pages in both `app/` and `app/[lang]/`.

- Handle default locale redirect in `middleware.ts`.
- Always pass `lang` from route params as a prop. Never use a client-side `useLocale()` hook where a Server Component can receive the locale from the URL.
- The `t()` function must accept `Locale` directly — never cast `locale as any`.

## Navigation

Use Next.js navigation primitives. Never use `window.location.href` for internal routes.

- `<Link>` for declarative navigation in JSX
- `useRouter().push()` for programmatic navigation (post-submit, auth redirect)
- `redirect()` from `next/navigation` in Server Components / Server Actions
- External links: `<a target="_blank" rel="noopener noreferrer">`

## Dynamic Imports

Use `next/dynamic` for components > 50KB or browser-only APIs (charts, maps, rich editors, animation-heavy sections).

```tsx
const HeavyChart = dynamic(() => import('@/components/HeavyChart'), {
  loading: () => <ChartSkeleton />,
  ssr: false,
})
```

Do NOT lazy-load above-the-fold content (delays LCP) or small UI components.

## useEffect Cleanup (CRITICAL)

Every `useEffect` that creates a timer, observer, listener, or fetch MUST return a cleanup function.

- `setTimeout` / `setInterval` → store ID, `clearTimeout` / `clearInterval` in cleanup
- `IntersectionObserver` / `ResizeObserver` / `MutationObserver` → `disconnect()` in cleanup
- `addEventListener` → `removeEventListener` in cleanup
- `fetch` → use `AbortController`, call `abort()` in cleanup

When nesting timers inside observer callbacks, track every timer ID and clean up all of them. Nested `setTimeout` chains without cleanup are a memory leak.

## dangerouslySetInnerHTML

Avoid `dangerouslySetInnerHTML` whenever possible:

- For i18n formatted text, use React components (`<Trans>`, split keys) instead of HTML strings.
- When CMS/user-generated HTML is unavoidable, sanitize with `DOMPurify` before rendering.

## React Keys

Never use array index as `key` for dynamic or reorderable lists. Use a stable unique identifier (`item.id`). Index keys are acceptable only for truly static, never-reordered lists.

## Static Data Extraction

Hardcoded data arrays (projects, team members, locations) do not belong inside components. Extract them to `lib/data/` or `constants/` and import.
