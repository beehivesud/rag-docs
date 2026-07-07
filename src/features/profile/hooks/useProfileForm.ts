'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { profileApi } from '../client/api'
import type { UpdateProfileInput, UserProfile } from '../interfaces/userprofile'
import { toast } from 'sonner'

export function useProfileForm(currentProfile: UserProfile | null, onSuccess?: () => void) {
  const queryClient = useQueryClient()

  const { mutate, isPending } = useMutation({
    mutationFn: async (data: UpdateProfileInput) => {
      if (!currentProfile) throw new Error('Profilo non caricato')

      const updateData: Partial<UpdateProfileInput> = {}

      if (data.email && data.email !== currentProfile.email) {
        updateData.email = data.email
      }
      if (data.name !== undefined && data.name !== currentProfile.name) {
        updateData.name = data.name
      }
      if (data.password) {
        updateData.password = data.password
      }

      if (Object.keys(updateData).length === 0) {
        toast.info('Nessuna modifica', {
          description: 'Non hai apportato modifiche al profilo',
        })
        throw new Error('NO_CHANGES')
      }

      return profileApi.update(updateData)
    },
    onSuccess: () => {
      toast.success('Profilo aggiornato con successo!')
      queryClient.invalidateQueries({ queryKey: ['profile'] })
      onSuccess?.()
    },
    onError: (error: Error) => {
      if (error.message === 'NO_CHANGES') return
      toast.error(error.message || "Errore durante l'aggiornamento")
    },
  })

  const handleUpdate = (data: UpdateProfileInput) => {
    mutate(data)
  }

  return {
    isSubmitting: isPending,
    handleUpdate,
  }
}
