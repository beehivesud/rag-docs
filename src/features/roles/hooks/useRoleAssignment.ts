'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { rolesApi } from '../client/api'
import { toast } from 'sonner'

export function useRoleAssignment(onSuccess?: () => void) {
  const queryClient = useQueryClient()
  const [selectedUserId, setSelectedUserId] = useState('')

  const assignMutation = useMutation({
    mutationFn: ({ userId, roleType }: { userId: string; roleType: string }) =>
      rolesApi.assignRole(userId, roleType),
    onSuccess: () => {
      toast.success('Ruolo assegnato con successo!')
      queryClient.invalidateQueries({ queryKey: ['roles-and-users'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setSelectedUserId('')
      onSuccess?.()
    },
    onError: (error: Error) => {
      toast.error(error.message || "Errore durante l'assegnazione")
    },
  })

  const removeMutation = useMutation({
    mutationFn: ({ userId, roleType }: { userId: string; roleType: string }) =>
      rolesApi.removeRole(userId, roleType),
    onSuccess: () => {
      toast.success('Ruolo rimosso con successo!')
      queryClient.invalidateQueries({ queryKey: ['roles-and-users'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
      onSuccess?.()
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Errore durante la rimozione')
    },
  })

  const handleAssignRole = (roleType: string) => {
    if (!selectedUserId || !roleType) {
      toast.error('Seleziona un utente e un ruolo')
      return
    }
    assignMutation.mutate({ userId: selectedUserId, roleType })
  }

  const handleRemoveRole = (userId: string, roleType: string) => {
    removeMutation.mutate({ userId, roleType })
  }

  const isRemoving =
    removeMutation.isPending && removeMutation.variables
      ? `${removeMutation.variables.userId}-${removeMutation.variables.roleType}`
      : null

  return {
    selectedUserId,
    setSelectedUserId,
    isAssigning: assignMutation.isPending,
    isRemoving,
    handleAssignRole,
    handleRemoveRole,
  }
}
