/**
 * Profile API Client
 * Client-side API calls for profile
 */

import type { UserProfile, UpdateProfileInput } from '../interfaces/userprofile'

export type { UserProfile, UpdateProfileInput }

export const profileApi = {
  /**
   * Fetch current user profile
   * @return User profile
   */
  async get(): Promise<UserProfile> {
    const response = await fetch('/api/profile')
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error?.message || 'Errore nel caricamento del profilo')
    }
    const result = await response.json()
    return result.data
  },

  /**
   * Update user profile
   * @param data - Data to update
   * @return Updated user profile
   */
  async update(data: UpdateProfileInput): Promise<UserProfile> {
    const response = await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error?.message || "Errore nell'aggiornamento")
    }

    const result = await response.json()
    return result.data
  },
}
