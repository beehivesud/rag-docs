import { PrismaClient } from '@/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { config } from 'dotenv'
import * as argon2 from 'argon2'
import { writeFileSync } from 'fs'

config()

async function hashPassword(password: string): Promise<string> {
  return await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  })
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

interface SeedUser {
  email: string
  password: string
  name: string
  role: 'user' | 'admin'
}

// Utenze fisse e semplici da testare: email prevedibili, password note.
// Password admin = "Admin123!", password utenti = "User123!".
const SEED_USERS: SeedUser[] = [
  { email: 'admin@example.com', password: 'Admin123!', name: 'Admin User', role: 'admin' },
  { email: 'admin2@example.com', password: 'Admin123!', name: 'Admin Due', role: 'admin' },
  { email: 'user@example.com', password: 'User123!', name: 'Utente Uno', role: 'user' },
  { email: 'user2@example.com', password: 'User123!', name: 'Utente Due', role: 'user' },
  { email: 'user3@example.com', password: 'User123!', name: 'Utente Tre', role: 'user' },
]

async function main() {
  console.log('🌱 Seeding database...')

  console.log('🧨 Resetting tables...')
  // Accounts e sessions referenziano users: vanno svuotati prima.
  await Promise.all([prisma.account.deleteMany(), prisma.session.deleteMany()])
  await prisma.user.deleteMany()
  console.log('✅ Tables reset completed')

  for (const u of SEED_USERS) {
    const passwordHash = await hashPassword(u.password)
    const user = await prisma.user.create({
      data: { email: u.email, name: u.name, role: u.role },
    })
    await prisma.account.create({
      data: {
        userId: user.id,
        accountId: user.id,
        providerId: 'credential',
        password: passwordHash,
      },
    })
    console.log(`  ✓ ${u.email} / ${u.password} [${u.role}]`)
  }

  writeFileSync('prisma/seeded-users.json', JSON.stringify(SEED_USERS, null, 2), 'utf-8')

  console.log('\n📄 Credenziali esportate in prisma/seeded-users.json')
  console.log('\n🎉 Seeding completato!')
  console.log('\n📝 Credenziali di test:')
  console.log('  Admin: admin@example.com / Admin123!')
  console.log('  User:  user@example.com  / User123!')
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    prisma.$disconnect()
  })
