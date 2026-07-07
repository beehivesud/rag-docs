/**
 * useRegisterForm - Smart Hook
 * Manages registration form state and logic with Tanstack Query
 */

'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { authService } from '../client/api'
import { RegisterData } from '../interfaces/auth'

export function useRegisterForm() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const { mutate: handleRegister, isPending: loading } = useMutation({
    mutationFn: (data: RegisterData) => authService.register(data),
    onSuccess: () => {
      setSuccess(true)
      setError('')

      setTimeout(() => {
        router.push('/login')
      }, 2000)
    },
    onError: (err: Error) => {
      setError(err.message || 'Error during registration')
      setSuccess(false)
    },
  })

  return {
    loading,
    error,
    success,
    handleRegister,
  }
}
