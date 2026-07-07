# JWT for External Services

This template issues short-lived JWTs so **external microservices** can authenticate
requests without calling back into the auth app on every request. They verify tokens
locally against the public JWKS.

This is distinct from the app's primary auth:

- **Web** — cookie sessions (`better-auth.session_token`).
- **Mobile** — Bearer session token (`Authorization: Bearer <sessionToken>`).
- **JWT (this document)** — short-lived access tokens for service-to-service calls only.

> The app is the **issuer**. It does not verify its own JWTs — that is the consumer's
> job. The consumer-side verifier therefore lives in the consuming service, not in this
> repo. See [Consumer side](#consumer-side-lives-in-the-external-service) for why
> `jwt-verify.ts` and the `jose` dependency were removed from `src/`.

## Issuer side (provided by this template)

Configured by the `jwt()` plugin in `src/_lib/auth/config.ts`:

| Property        | Value                                                            |
| --------------- | ---------------------------------------------------------------- |
| Algorithm       | EdDSA (Ed25519)                                                  |
| Expiry          | 15 minutes                                                       |
| Issuer/Audience | `BETTER_AUTH_URL`                                                |
| Key rotation    | every 7 days, 24h grace period                                   |
| Private keys    | encrypted at rest with XChaCha20-Poly1305 (`BETTER_AUTH_SECRET`) |

Payload shape (`definePayload`):

```jsonc
{
  "sub": "<user id>",
  "email": "<email>",
  "role": "user | admin",
  // plus standard claims: iss, aud, iat, exp
}
```

### Endpoints (owned by Better Auth)

- `GET /api/auth/token` — exchange an authenticated session (cookie or Bearer) for a
  fresh access token.
- `GET /api/auth/jwks` — public JSON Web Key Set used by consumers to verify tokens.

```bash
# Issue a token from an existing session
curl -H "Authorization: Bearer <sessionToken>" \
  https://your-app.example.com/api/auth/token
```

## Consumer side (lives in the external service)

The verifier validates an incoming token against the app's JWKS. It belongs in the
**resource server** that consumes the token — that service installs `jose` itself and
caches the remote key set. Below is a reference implementation (the former
`src/_lib/auth/jwt-verify.ts`, kept here as documentation):

```ts
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose'

export interface JwtClaims extends JWTPayload {
  sub: string
  email: string
  role: string
}

const getJwksUrl = (): URL => {
  const baseUrl = process.env.BETTER_AUTH_URL
  if (!baseUrl) {
    throw new Error('BETTER_AUTH_URL is not configured')
  }
  return new URL('/api/auth/jwks', baseUrl)
}

// Cache the remote JWKS so verification does not refetch keys on every request.
let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null
let cacheCreatedAt = 0
const CACHE_TTL_MS = 60 * 60 * 1000

const getJwks = (): ReturnType<typeof createRemoteJWKSet> => {
  const now = Date.now()
  if (!cachedJwks || now - cacheCreatedAt > CACHE_TTL_MS) {
    cachedJwks = createRemoteJWKSet(getJwksUrl(), {
      cooldownDuration: 30_000,
      cacheMaxAge: CACHE_TTL_MS,
    })
    cacheCreatedAt = now
  }
  return cachedJwks
}

export const verifyJwt = async (token: string): Promise<JwtClaims> => {
  if (!token || token.trim().length === 0) {
    throw new Error('JWT token is required')
  }
  if (token.split('.').length !== 3) {
    throw new Error('Malformed JWT token')
  }

  const expected = process.env.BETTER_AUTH_URL
  if (!expected) {
    throw new Error('BETTER_AUTH_URL is not configured')
  }

  try {
    const { payload } = await jwtVerify(token, getJwks(), {
      issuer: expected,
      audience: expected,
    })
    return payload as JwtClaims
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'unknown error'
    throw new Error(`JWT verification failed: ${reason}`)
  }
}
```

Install the single dependency in the consuming service:

```bash
pnpm add jose
```

Set `BETTER_AUTH_URL` in the consumer to this app's base URL so it resolves the JWKS
and validates `iss`/`aud`.

## Why this was removed from `src/`

`verifyJwt` was consumer-side code sitting in the issuer app, where nothing imported it.
Removing it (and `jose`) keeps the issuer's dependency surface honest: the app issues
tokens and exposes JWKS, while verification is the responsibility of each downstream
service. The full flow is preserved here as a reference rather than as dead code.
