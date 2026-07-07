'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSession } from '@/features/auth/hooks'
import { usePermissions } from '@/features/auth/hooks'
import { usersApi } from '../client/api'
import type { User } from '../interfaces/user'

export function useUsersList() {
  const { user: currentUser } = useSession()
  const { canViewUsers } = usePermissions()
  const [searchQuery, setSearchQuery] = useState('')

  const {
    data: users = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['users'],
    queryFn: usersApi.getAll,
    enabled: !!currentUser && canViewUsers,
  })

  const query = searchQuery.toLowerCase()
  const filteredUsers = searchQuery.trim()
    ? users.filter(
        (user: User) =>
          user.email.toLowerCase().includes(query) || user.name?.toLowerCase().includes(query),
      )
    : users

  return {
    users: filteredUsers,
    totalUsers: users.length,
    isLoading,
    searchQuery,
    setSearchQuery,
    refetch,
    canViewUsers,
  }
}
