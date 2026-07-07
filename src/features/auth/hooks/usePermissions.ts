'use client'

import { useRole } from './useRole'

export function usePermissions() {
  const role = useRole()

  return {
    ...role,
    canManageUsers: role.isAdmin(),
    canManageRoles: role.isAdmin(),
    canViewUsers: role.isAdmin(),
    canViewRoles: role.isAdmin(),
    canCreateUsers: role.isAdmin(),
    canEditUsers: role.isAdmin(),
    canDeleteUsers: role.isAdmin(),
  }
}
