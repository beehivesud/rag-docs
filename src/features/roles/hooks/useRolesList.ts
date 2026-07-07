'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSession } from '@/features/auth/hooks'
import { usePermissions } from '@/features/auth/hooks'
import { getUserDisplayName } from '@/_lib/rbac'
import { rolesApi } from '../client/api'
import { usersApi } from '@/features/users/client/api'
import type { User } from '@/features/users/interfaces/user'

export function useRolesList() {
  const { user: currentUser } = useSession()
  const { canManageRoles } = usePermissions()
  const [selectedRole, setSelectedRole] = useState<string | null>(null)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['roles-and-users'],
    queryFn: async () => {
      const [rolesData, usersData] = await Promise.all([rolesApi.getAll(), usersApi.getAll()])
      return { roles: rolesData, users: usersData }
    },
    enabled: !!currentUser && canManageRoles,
  })

  const getUsersWithRole = (roleType: string): User[] => {
    return data?.users.filter((user) => user.role === roleType) ?? []
  }

  const getUsersWithoutRole = (roleType: string): User[] => {
    return data?.users.filter((user) => user.role !== roleType) ?? []
  }

  return {
    roles: data?.roles ?? [],
    users: data?.users ?? [],
    isLoading,
    selectedRole,
    setSelectedRole,
    getUsersWithRole,
    getUsersWithoutRole,
    getUserDisplayName,
    refetch,
    canManageRoles,
    currentUserId: currentUser?.id,
  }
}
