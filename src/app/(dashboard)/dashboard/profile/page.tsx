'use client'

import { useProfile, useProfileForm } from '@/features/profile/hooks'
import { ProfileInfo, ProfileEditForm } from '@/features/profile/components'

export default function ProfilePage() {
  const { profile, isLoading, refetch } = useProfile()
  const { isSubmitting, handleUpdate } = useProfileForm(profile, refetch)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-lg">Caricamento...</div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto w-full">
        <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 px-4 py-3 rounded">
          Errore nel caricamento del profilo
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto w-full space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Il Mio Profilo</h2>
        <p className="text-muted-foreground">Gestisci le tue informazioni personali</p>
      </div>

      <ProfileInfo id={profile.id} role={profile.role} createdAt={profile.createdAt} />

      <ProfileEditForm
        defaultValues={{
          email: profile.email,
          name: profile.name || '',
        }}
        onSubmit={handleUpdate}
        isSubmitting={isSubmitting}
      />
    </div>
  )
}
