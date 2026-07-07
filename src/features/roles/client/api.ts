/**
 * Roles API Client
 * Client-side API calls for roles
 */
import type { RoleCount } from '../interfaces/role'

export const rolesApi = {
  /**
   * Fetch all roles
   * @returns roles with user count
   */
  async getAll(): Promise<RoleCount[]> {
    const response = await fetch('/api/roles')
    if (!response.ok) {
      throw new Error('Errore nel caricamento dei ruoli')
    }
    const result = await response.json()
    return result.data
  },

  /**
   * Assign role to user
   * @param userId - ID of the user
   * @param roleType - Type of the role to assign
   * @return void
   */
  async assignRole(userId: string, roleType: string): Promise<void> {
    const response = await fetch('/api/roles/assign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, roleType }),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error?.message || "Errore nell'assegnazione del ruolo")
    }
  },

  /**
   * Remove role from user
   * @param userId - ID of the user
   * @param roleType - Type of the role to remove
   * @return void
   */
  async removeRole(userId: string, roleType: string): Promise<void> {
    const response = await fetch('/api/roles/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, roleType }),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error?.message || 'Errore nella rimozione del ruolo')
    }
  },
}
