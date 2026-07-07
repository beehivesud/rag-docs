import { authClient } from '@/_lib/auth/client'
import { RegisterData } from '../interfaces/auth'

export const authService = {
  async login(credentials: { email: string; password: string }) {
    return authClient.signIn.email({
      email: credentials.email,
      password: credentials.password,
    })
  },

  async register(data: RegisterData): Promise<void> {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error?.message || 'Errore durante la registrazione')
    }
  },
}
