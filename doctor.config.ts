// React Doctor configuration — https://react.doctor/docs/configuration/config-files
//
// Vendored shadcn/ui primitives under src/components/ui/** follow upstream
// conventions we keep verbatim so they stay updatable from shadcn. We scope
// no-multi-comp off that path only (mirroring the eslint carve-out for the same
// dir): primitives intentionally co-locate related parts in one file, e.g.
// Avatar + AvatarImage + AvatarFallback. App code under src/features/** still
// gets the rule.
//
// The auth login/register hooks legitimately have no TanStack Query cache to
// invalidate: login re-syncs server state via router.refresh() (the documented
// false-positive case for this rule), and register redirects an anonymous user
// to /login. We scope query-mutation-missing-invalidation off that path only;
// every other feature still gets the rule.
const config = {
  ignore: {
    overrides: [
      {
        files: ['src/components/ui/**'],
        rules: ['react-doctor/no-multi-comp'],
      },
      {
        files: ['src/features/auth/hooks/**'],
        rules: ['react-doctor/query-mutation-missing-invalidation'],
      },
    ],
  },
}

export default config
