/**
 * Users API Client
 * Client-side API calls for users
 */

import type { User } from '../interfaces/user'
import type { CreateUserInput, UpdateUserInput } from '@/_lib/validations/zod-schemas'

export const usersApi = {
  /**
   * Fetch all users
   * @return List of users
   */
  async getAll(): Promise<User[]> {
    const response = await fetch('/api/users')
    if (!response.ok) {
      throw new Error('Errore nel caricamento degli utenti')
    }
    const result = await response.json()
    return result.data
  },

  /**
   * Create new user
   * @param data - Data for the new user
   * @return Created user
   */
  async create(data: CreateUserInput): Promise<User> {
    const response = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error?.message || "Errore nella creazione dell'utente")
    }

    const result = await response.json()
    return result.data
  },

  /**
   * Update user
   * @param userId - ID of the user to update
   * @param data - Data to update
   * @return Updated user
   */
  async update(id: string, data: UpdateUserInput): Promise<User> {
    const response = await fetch(`/api/users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error?.message || "Errore nell'aggiornamento dell'utente")
    }

    const result = await response.json()
    return result.data
  },

  /**
   * Delete user
   * @param userId - ID of the user to delete
   * @return void
   */
  async delete(id: string): Promise<void> {
    const response = await fetch(`/api/users/${id}`, {
      method: 'DELETE',
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error?.message || "Errore nell'eliminazione dell'utente")
    }
  },
}
