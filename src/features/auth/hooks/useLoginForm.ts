'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { authService } from '../client/api'
import { LoginCredentials } from '../interfaces/auth'

export function useLoginForm() {
  const router = useRouter()
  const [error, setError] = useState('')

  const { mutate: handleLogin, isPending: loading } = useMutation({
    mutationFn: (credentials: LoginCredentials) => authService.login(credentials),
    onSuccess: (result) => {
      if (result.error) {
        setError(result.error.message || 'Invalid credentials')
      } else {
        router.push('/dashboard')
        router.refresh()
      }
    },
    onError: () => {
      setError('Error during login')
    },
  })

  return {
    loading,
    error,
    handleLogin,
  }
}
