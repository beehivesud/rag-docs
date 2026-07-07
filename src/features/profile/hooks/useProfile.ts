/**
 * useProfile - Smart Hook
 * Manages profile data fetching with Tanstack Query
 */

'use client'

import { useQuery } from '@tanstack/react-query'
import { profileApi } from '../client/api'
import { toast } from 'sonner'

export function useProfile() {
  const {
    data: profile,
    isLoading,
    refetch,
    error,
  } = useQuery({
    queryKey: ['profile'],
    queryFn: profileApi.get,
  })

  // Show error toast only when there's an actual error
  if (error) {
    console.error('Profile fetch error:', error)
    toast.error('Errore nel caricamento del profilo')
  }

  return {
    profile: profile ?? null,
    isLoading,
    refetch,
  }
}
