import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { admin, bearer, jwt } from 'better-auth/plugins'
import { prisma } from '@/_lib/utils/db'
import { getAllowedOrigins } from '@/_lib/cors/allowed-origins'
import { hashPassword, verifyPassword } from '@beehivesud/beehive-utils/server'

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'postgresql' }),
  emailAndPassword: {
    enabled: true,
    password: {
      hash: (password) => hashPassword(password),
      verify: ({ password, hash }) => verifyPassword(hash, password),
    },
    minPasswordLength: 8,
  },
  plugins: [
    admin({ defaultRole: 'user', adminRoles: ['admin'] }),
    jwt({
      jwt: {
        issuer: process.env.BETTER_AUTH_URL,
        audience: process.env.BETTER_AUTH_URL,
        expirationTime: '15m',
        definePayload: ({ user }) => ({
          sub: user.id,
          email: user.email,
          role: user.role,
        }),
      },
      jwks: {
        keyPairConfig: { alg: 'EdDSA', crv: 'Ed25519' },
        rotationInterval: 7 * 24 * 60 * 60,
        gracePeriod: 24 * 60 * 60,
      },
    }),
    bearer(),
  ],
  trustedOrigins: [...getAllowedOrigins()],
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  user: {
    modelName: 'user',
  },
  advanced: {
    database: {
      generateId: 'uuid',
    },
  },
  secret: process.env.BETTER_AUTH_SECRET!,
})

export type Session = typeof auth.$Infer.Session
