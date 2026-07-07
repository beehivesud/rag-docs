'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { usersApi } from '../client/api'
import { toast } from 'sonner'
import type { CreateUserInput, UpdateUserInput } from '@/_lib/validations/zod-schemas'

interface UseUserFormOptions {
  mode: 'create' | 'edit'
  userId?: string
  onSuccess?: () => void
}

export function useUserForm({ mode, userId, onSuccess }: UseUserFormOptions) {
  const queryClient = useQueryClient()

  const createMutation = useMutation({
    mutationFn: (data: CreateUserInput) => usersApi.create(data),
    onSuccess: () => {
      toast.success('User created successfully!')
      queryClient.invalidateQueries({ queryKey: ['users'] })
      onSuccess?.()
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Error during creation')
    },
  })

  const updateMutation = useMutation({
    mutationFn: (data: UpdateUserInput) => {
      if (!userId) throw new Error('User ID missing')
      return usersApi.update(userId, data)
    },
    onSuccess: () => {
      toast.success('User updated successfully!')
      queryClient.invalidateQueries({ queryKey: ['users'] })
      onSuccess?.()
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Error during update')
    },
  })

  const mutation = mode === 'create' ? createMutation : updateMutation

  return {
    isSubmitting: mutation.isPending,
    handleSubmit: async (data: CreateUserInput | UpdateUserInput) => {
      if (mode === 'create') {
        await createMutation.mutateAsync(data as CreateUserInput)
      } else {
        await updateMutation.mutateAsync(data as UpdateUserInput)
      }
    },
  }
}
