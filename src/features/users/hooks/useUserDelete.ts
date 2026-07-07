'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { usersApi } from '../client/api'
import type { User } from '../interfaces/user'
import { toast } from 'sonner'

export function useUserDelete(onSuccess?: () => void) {
  const queryClient = useQueryClient()
  const [selectedUser, setSelectedUser] = useState<User | null>(null)

  const { mutate, isPending } = useMutation({
    mutationFn: (userId: string) => usersApi.delete(userId),
    onSuccess: () => {
      toast.success('User deleted successfully!')
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setSelectedUser(null)
      onSuccess?.()
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Error during deletion')
    },
  })

  const handleDelete = () => {
    if (!selectedUser) return
    mutate(selectedUser.id)
  }

  return {
    isDeleting: isPending,
    selectedUser,
    setSelectedUser,
    handleDelete,
  }
}
